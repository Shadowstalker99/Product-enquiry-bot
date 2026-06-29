import sqlite3
import os

DB_PATH = "data/system.db"

def init_db():
    os.makedirs("data", exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Updated Enquiries Table with user_id and retry_count
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS enquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            rso_name TEXT,
            store_location TEXT,
            customer_name TEXT,
            product_service TEXT,
            contact_info TEXT,
            budget TEXT,
            details TEXT,
            image_data TEXT,
            status TEXT DEFAULT 'DRAFT',
            retry_count INTEGER DEFAULT 0,
            confidence_score REAL DEFAULT 0.0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chat_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT,
            sender TEXT,
            message TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    conn.commit()
    conn.close()

def get_draft_enquiry(user_id):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM enquiries WHERE user_id = ? AND status = "DRAFT" ORDER BY created_at DESC LIMIT 1', (user_id,))
    row = cursor.fetchone()
    conn.close()
    return row

def create_enquiry(user_id, data, confidence_score):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO enquiries (user_id, rso_name, store_location, customer_name, product_service, contact_info, budget, details, image_data, confidence_score)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ''', (user_id, data.rso_name, data.store_location, data.customer_name, data.product_service, data.contact_info, data.budget, data.details, data.image_data, confidence_score))
    conn.commit()
    conn.close()

def update_enquiry(enquiry_id, updates, increment_retry=False):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    
    # Build dynamic update query
    query = "UPDATE enquiries SET "
    params = []
    for key, value in updates.items():
        if value is not None:
            query += f"{key} = ?, "
            params.append(value)
    
    if increment_retry:
        query += "retry_count = retry_count + 1, "
    
    # Remove last comma and space
    query = query.rstrip(", ")
    query += " WHERE id = ?"
    params.append(enquiry_id)
    
    cursor.execute(query, params)
    conn.commit()
    conn.close()

def finalize_enquiry(enquiry_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('UPDATE enquiries SET status = "SUBMITTED" WHERE id = ?', (enquiry_id,))
    conn.commit()
    conn.close()

def mark_enquiry_urgent(enquiry_id):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('UPDATE enquiries SET status = "URGENT" WHERE id = ?', (enquiry_id,))
    conn.commit()
    conn.close()

def log_chat(user_id, sender, message):
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()
    cursor.execute('INSERT INTO chat_logs (user_id, sender, message) VALUES (?, ?, ?)', (user_id, sender, message))
    conn.commit()
    conn.close()

def get_all_enquiries(status=None):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    if status:
        cursor.execute('SELECT * FROM enquiries WHERE status = ? ORDER BY created_at DESC', (status,))
    else:
        cursor.execute('SELECT * FROM enquiries ORDER BY created_at DESC')
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]

def get_enquiry_by_id(enquiry_id):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM enquiries WHERE id = ?', (enquiry_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def get_chat_logs(user_id):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM chat_logs WHERE user_id = ? ORDER BY timestamp ASC', (user_id,))
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]
