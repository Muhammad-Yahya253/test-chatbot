"""
Database initialization script
Run this if you need to reset the database
"""
import sqlite3
import os

DATABASE = "chatbot.db"

def init_database():
    # Remove old database if exists
    if os.path.exists(DATABASE):
        print(f"🗑️  Removing old database: {DATABASE}")
        os.remove(DATABASE)
    
    # Create new database
    print(f"📦 Creating new database: {DATABASE}")
    conn = sqlite3.connect(DATABASE)
    cursor = conn.cursor()
    
    # Create tables
    cursor.executescript('''
        CREATE TABLE conversations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        
        CREATE TABLE messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            conversation_id INTEGER NOT NULL,
            role TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
        );
        
        CREATE INDEX idx_messages_conv ON messages(conversation_id);
    ''')
    
    conn.commit()
    conn.close()
    
    print("✅ Database initialized successfully!")
    print("✅ Tables created: conversations, messages")
    print("✅ Ready to use!")

if __name__ == "__main__":
    init_database()
