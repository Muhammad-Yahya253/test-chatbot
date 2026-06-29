import os
import json
import sqlite3
from flask import Flask, jsonify, request, Response, stream_with_context, g
from flask_cors import CORS
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "AIzaSyAb8RN6IbjmqlJ6Xie20yflxXtuPfA0bExw6V8SCrFXkWfnRD8A")
DATABASE = "chatbot.db"

# ── DB helpers ────────────────────────────────────────────────────────────────

def get_db():
    db = getattr(g, "_database", None)
    if db is None:
        db = g._database = sqlite3.connect(DATABASE)
        db.row_factory = sqlite3.Row
    return db

@app.teardown_appcontext
def close_connection(exception):
    db = getattr(g, "_database", None)
    if db is not None:
        db.close()

def init_db():
    with app.app_context():
        db = get_db()
        db.executescript("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id INTEGER NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
            );
            CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id);
        """)
        db.commit()
        print("✅ Database ready")

# ── Gemini helper ─────────────────────────────────────────────────────────────

def call_gemini_stream(contents):
    """
    Try google-genai (new SDK) first, fall back to google-generativeai (old SDK).
    Both are tried so either package works regardless of what's installed.
    """
    try:
        from google import genai as genai_new
        client = genai_new.Client(api_key=GEMINI_API_KEY)
        response = client.models.generate_content_stream(
            model="gemini-2.5-flash",
            contents=contents,
            config={"max_output_tokens": 8192, "temperature": 0.7},
        )
        for chunk in response:
            text = getattr(chunk, "text", None)
            if text:
                yield text
        return
    except Exception as e1:
        print(f"[genai-new] failed: {e1}")

    try:
        import google.generativeai as genai_old
        genai_old.configure(api_key=GEMINI_API_KEY)
        model = genai_old.GenerativeModel(
            "gemini-2.5-flash",
            generation_config={"max_output_tokens": 8192, "temperature": 0.7},
        )
        response = model.generate_content(contents, stream=True)
        for chunk in response:
            if chunk.text:
                yield chunk.text
        return
    except Exception as e2:
        print(f"[genai-old] failed: {e2}")
        raise RuntimeError(f"Both Gemini SDK calls failed. Last error: {e2}")

# ── Health ────────────────────────────────────────────────────────────────────

@app.route("/api/healthz")
def health():
    return jsonify({"status": "ok"})

# ── Conversations ─────────────────────────────────────────────────────────────

@app.route("/api/gemini/conversations", methods=["GET"])
def list_conversations():
    cur = get_db().cursor()
    cur.execute("SELECT id, title, created_at FROM conversations ORDER BY created_at ASC")
    rows = cur.fetchall()
    return jsonify([{"id": r["id"], "title": r["title"], "createdAt": r["created_at"]} for r in rows])

@app.route("/api/gemini/conversations", methods=["POST"])
def create_conversation():
    body = request.get_json()
    if not body or "title" not in body:
        return jsonify({"error": "title required"}), 400
    db = get_db()
    cur = db.cursor()
    cur.execute("INSERT INTO conversations (title) VALUES (?)", (body["title"],))
    db.commit()
    cur.execute("SELECT id, title, created_at FROM conversations WHERE id = ?", (cur.lastrowid,))
    row = cur.fetchone()
    return jsonify({"id": row["id"], "title": row["title"], "createdAt": row["created_at"]}), 201

@app.route("/api/gemini/conversations/<int:conv_id>", methods=["GET"])
def get_conversation(conv_id):
    db = get_db()
    cur = db.cursor()
    cur.execute("SELECT id, title, created_at FROM conversations WHERE id = ?", (conv_id,))
    conv = cur.fetchone()
    if not conv:
        return jsonify({"error": "Not found"}), 404
    cur.execute(
        "SELECT id, conversation_id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conv_id,),
    )
    msgs = cur.fetchall()
    return jsonify({
        "id": conv["id"], "title": conv["title"], "createdAt": conv["created_at"],
        "messages": [{"id": m["id"], "conversationId": m["conversation_id"], "role": m["role"], "content": m["content"], "createdAt": m["created_at"]} for m in msgs],
    })

@app.route("/api/gemini/conversations/<int:conv_id>", methods=["DELETE"])
def delete_conversation(conv_id):
    db = get_db()
    cur = db.cursor()
    cur.execute("SELECT id FROM conversations WHERE id = ?", (conv_id,))
    if not cur.fetchone():
        return jsonify({"error": "Not found"}), 404
    cur.execute("DELETE FROM conversations WHERE id = ?", (conv_id,))
    db.commit()
    return "", 204

# ── Messages ──────────────────────────────────────────────────────────────────

@app.route("/api/gemini/conversations/<int:conv_id>/messages", methods=["GET"])
def list_messages(conv_id):
    cur = get_db().cursor()
    cur.execute(
        "SELECT id, conversation_id, role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conv_id,),
    )
    rows = cur.fetchall()
    return jsonify([{"id": m["id"], "conversationId": m["conversation_id"], "role": m["role"], "content": m["content"], "createdAt": m["created_at"]} for m in rows])

@app.route("/api/gemini/conversations/<int:conv_id>/messages", methods=["POST"])
def send_message(conv_id):
    body = request.get_json()
    if not body or "content" not in body:
        return jsonify({"error": "content required"}), 400

    user_content = body["content"]
    image_base64 = body.get("imageBase64")
    image_mime = body.get("imageMimeType")

    db = get_db()
    cur = db.cursor()

    cur.execute("SELECT id FROM conversations WHERE id = ?", (conv_id,))
    if not cur.fetchone():
        return jsonify({"error": "Conversation not found"}), 404

    cur.execute(
        "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)",
        (conv_id, "user", user_content),
    )
    db.commit()

    cur.execute(
        "SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conv_id,),
    )
    all_messages = list(cur.fetchall())

    # Build contents for Gemini
    contents = []
    for i, m in enumerate(all_messages):
        is_last = i == len(all_messages) - 1
        parts = []
        if is_last and m["role"] == "user" and image_base64 and image_mime:
            parts.append({"inline_data": {"mime_type": image_mime, "data": image_base64}})
        parts.append({"text": m["content"]})
        contents.append({"role": "model" if m["role"] == "assistant" else "user", "parts": parts})

    def generate():
        full_response = ""
        try:
            for text_chunk in call_gemini_stream(contents):
                full_response += text_chunk
                yield f"data: {json.dumps({'content': text_chunk})}\n\n"

            # Persist assistant reply
            db2 = sqlite3.connect(DATABASE)
            db2.execute(
                "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)",
                (conv_id, "assistant", full_response),
            )
            db2.commit()
            db2.close()

            yield f"data: {json.dumps({'done': True})}\n\n"

        except Exception as e:
            err_str = str(e)
            print(f"[generate] error: {err_str}")

            if "API_KEY_INVALID" in err_str or "API key not valid" in err_str or "INVALID_ARGUMENT" in err_str:
                friendly = "⚠️ **Invalid API key.** Your Gemini API key is not valid.\n\nTo fix this:\n1. Go to [https://aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)\n2. Create a new API key (free)\n3. Update `GEMINI_API_KEY` in `api-server/.env`\n4. Restart the backend server"
            elif "quota" in err_str.lower() or "429" in err_str or "RESOURCE_EXHAUSTED" in err_str:
                friendly = "⚠️ **Quota exceeded.** You've hit the Gemini free-tier limit. Wait a minute and try again, or use a different API key."
            elif "not found" in err_str.lower() and "model" in err_str.lower():
                friendly = "⚠️ **Model not available.** The Gemini model requested isn't available on this API key's plan."
            else:
                friendly = f"⚠️ **AI error:** {err_str}"

            db2 = sqlite3.connect(DATABASE)
            db2.execute(
                "INSERT INTO messages (conversation_id, role, content) VALUES (?, ?, ?)",
                (conv_id, "assistant", friendly),
            )
            db2.commit()
            db2.close()

            yield f"data: {json.dumps({'content': friendly})}\n\n"
            yield f"data: {json.dumps({'done': True})}\n\n"

    # Always return 200 — errors are streamed as messages inside the chat
    return Response(
        stream_with_context(generate()),
        status=200,
        content_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no", "Connection": "keep-alive"},
    )

if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", 5000))
    print(f"🚀 Backend running on http://localhost:{port}")
    print(f"🔑 API key: {GEMINI_API_KEY[:12]}...")
    app.run(host="0.0.0.0", port=port, debug=True, threaded=True)
