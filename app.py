from flask import Flask, render_template, request, jsonify, session, redirect, url_for
import mysql.connector
import os
from werkzeug.utils import secure_filename
from datetime import datetime
from ultralytics import YOLO
import cv2 


app = Flask(__name__)
app.secret_key = 'kunci_rahasia_skripsi_rafdi'

app.config['UPLOAD_FOLDER'] = 'static/uploads/'
app.config['MAX_CONTENT_LENGTH'] = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = {'png', 'jpg', 'jpeg'}

DB_CONFIG = {
    'host': 'localhost',
    'user': 'root',
    'password': '',
    'database': 'db_skripsi_tomat'
}

print("Memuat model YOLOv8...")
model = YOLO('best.pt') 

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def get_db_connection():
    return mysql.connector.connect(
        host=DB_CONFIG['host'],
        user=DB_CONFIG['user'],
        password=DB_CONFIG['password'],
        database=DB_CONFIG['database']
    )

def predict_tomato_yolo(filepath):
    results = model.predict(source=filepath, conf=0.25)
    folder_path, file_name = os.path.split(filepath)
    nama_file_bbox = "bbox_" + file_name
    filepath_bbox = os.path.join(folder_path, nama_file_bbox)
    res_plotted = results[0].plot()
    cv2.imwrite(filepath_bbox, res_plotted)
    counts = {'Mentah': 0, 'Setengah Matang': 0, 'Matang Penuh': 0, 'Busuk': 0}
    total_conf = 0.0
    total_objects = 0
    names_dict = results[0].names

    for box in results[0].boxes:
        class_id = int(box.cls[0])
        conf = float(box.conf[0])
        class_name = names_dict[class_id].strip().upper()

        if class_name == 'M':
            counts['Mentah'] += 1
        elif class_name == 'SM':
            counts['Setengah Matang'] += 1
        elif class_name == 'MP':
            counts['Matang Penuh'] += 1
        elif class_name == 'BC':
            counts['Busuk'] += 1
        else:
            print(f"[WARNING] Label tidak dikenali: '{class_name}'")
            continue

        total_conf += conf
        total_objects += 1

    jml_mentah = counts['Mentah']
    jml_setengah_matang = counts['Setengah Matang']
    jml_matang_penuh = counts['Matang Penuh']
    jml_busuk = counts['Busuk']
    rincian = []
    if jml_mentah > 0:
        rincian.append(f"{jml_mentah} Mentah")
    if jml_setengah_matang > 0:
        rincian.append(f"{jml_setengah_matang} Setengah Matang")
    if jml_matang_penuh > 0:
        rincian.append(f"{jml_matang_penuh} Matang Penuh")
    if jml_busuk > 0:
        rincian.append(f"{jml_busuk} Busuk")
    if rincian:
        hasil_klasifikasi = f"Total {total_objects} Buah: " + ", ".join(rincian)
    else:
        hasil_klasifikasi = "Tidak ada objek tomat terdeteksi"
    if total_objects == 0:
        estimasi = "Tidak ada tomat terdeteksi"
    else:
        kelas_mayoritas = max(counts, key=counts.get)
        if kelas_mayoritas == 'Mentah':
            estimasi = "Mentah: 7 - 10 Hari"
        elif kelas_mayoritas == 'Setengah Matang':
            estimasi = "Setengah Matang: 3 - 5 Hari"
        elif kelas_mayoritas == 'Matang Penuh':
            estimasi = "Matang Penuh: 1 - 2 Hari"
        else:
            estimasi = "Busuk: Segera Buang!"
    if total_objects > 0:
        akurasi = round((total_conf / total_objects) * 100, 2)
    else:
        akurasi = 0.0
    return hasil_klasifikasi, estimasi, akurasi, nama_file_bbox

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    username = data.get('username')
    password = data.get('password')
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE username = %s AND password = %s", (username, password))
        user = cursor.fetchone()
        
        cursor.close()
        conn.close()
        
        if user:
            if user['status_akun'] == 'nonaktif':
                return jsonify({'status': 'error', 'message': 'Akun Anda telah dinonaktifkan Admin.'}), 403
                
            session['id_user'] = user['id_user'] 
            session['nama_lengkap'] = user['nama_lengkap']
            session['role'] = user['role']
            
            return jsonify({
                'status': 'success', 
                'message': 'Login berhasil', 
                'nama': user['nama_lengkap'],
                'role': user['role']
            }), 200
        else:
            return jsonify({'status': 'error', 'message': 'Username/No.WA atau password salah'}), 401
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/logout', methods=['POST'])
def logout():
    session.clear()
    return jsonify({'status': 'success', 'message': 'Logout berhasil'}), 200

@app.route('/api/check_session', methods=['GET'])
def check_session():
    if 'id_user' in session:
        return jsonify({
            'logged_in': True, 
            'nama': session.get('nama_lengkap'),
            'role': session.get('role')
        }), 200
    return jsonify({'logged_in': False}), 200

@app.route('/api/predict', methods=['POST'])
def predict():
    if 'id_user' not in session:
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu'}), 401
        
    if 'file_tomat' not in request.files:
        return jsonify({'status': 'error', 'message': 'Tidak ada file gambar'}), 400
        
    file = request.files['file_tomat']
    if file.filename == '':
        return jsonify({'status': 'error', 'message': 'File tidak valid'}), 400
        
    if file and allowed_file(file.filename):
        filename = secure_filename(file.filename)
        nama_file_unik = f"{datetime.now().strftime('%Y%m%d%H%M%S')}_{filename}"
        filepath = os.path.join(app.config['UPLOAD_FOLDER'], nama_file_unik)
        file.save(filepath)
        hasil_klasifikasi, estimasi, akurasi, nama_file_bbox = predict_tomato_yolo(filepath)
        
        return jsonify({
            'status': 'success',
            'data': {
                'kematangan': hasil_klasifikasi,
                'estimasi': estimasi,
                'akurasi': f"{akurasi}%",
                'image_url': f"/static/uploads/{nama_file_bbox}",
                'filename_asli': nama_file_bbox 
            }
        }), 200
    return jsonify({'status': 'error', 'message': 'Format file tidak diizinkan'}), 400

@app.route('/api/save', methods=['POST'])
def save_prediction():
    if 'id_user' not in session:
        return jsonify({'status': 'error', 'message': 'Silakan login terlebih dahulu'}), 401
    
    data = request.json
    filename = data.get('filename_asli')
    kematangan = data.get('kematangan')
    estimasi = data.get('estimasi')
    akurasi = data.get('akurasi')
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        sql = """INSERT INTO riwayat_klasifikasi 
                 (id_user, file_citra, hasil_klasifikasi, estimasi_masa_simpan, tingkat_kepercayaan) 
                 VALUES (%s, %s, %s, %s, %s)"""
        val = (session['id_user'], filename, kematangan, estimasi, akurasi)
        cursor.execute(sql, val)
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'status': 'success', 'message': 'Data berhasil disimpan'}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': f'Database error: {str(e)}'}), 500

@app.route('/api/history', methods=['GET'])
def get_history():
    if 'id_user' not in session:
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 401
        
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT file_citra, hasil_klasifikasi, estimasi_masa_simpan, tingkat_kepercayaan, waktu_deteksi 
            FROM riwayat_klasifikasi 
            WHERE id_user = %s 
            ORDER BY waktu_deteksi DESC
        """, (session['id_user'],))
        
        history = cursor.fetchall()
        cursor.close()
        conn.close()
        
        for item in history:
            item['kematangan']    = item['hasil_klasifikasi']
            item['akurasi']       = item['tingkat_kepercayaan']
            item['waktu_prediksi'] = item['waktu_deteksi'].strftime("%d %b %Y, %H:%M") if item['waktu_deteksi'] else '-'
            item['image_url']     = f"/static/uploads/{item['file_citra']}"
            
        return jsonify({'status': 'success', 'data': history}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/admin/stats', methods=['GET'])
def admin_stats():
    if 'id_user' not in session or session.get('role') != 'admin':
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 403
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        
        cursor.execute("SELECT COUNT(*) as total FROM users WHERE role = 'pedagang'")
        total_users = cursor.fetchone()['total']
        
        cursor.execute("SELECT COUNT(*) as total FROM riwayat_klasifikasi")
        total_scans = cursor.fetchone()['total']
        
        cursor.close()
        conn.close()
        return jsonify({'status': 'success', 'data': {'total_users': total_users, 'total_scans': total_scans}}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/admin/history', methods=['GET'])
def get_global_history():
    if 'id_user' not in session or session.get('role') != 'admin':
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 403
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=True)
        cursor.execute("""
            SELECT r.*, u.nama_lengkap, u.username 
            FROM riwayat_klasifikasi r
            JOIN users u ON r.id_user = u.id_user 
            ORDER BY r.waktu_deteksi DESC
        """)
        history = cursor.fetchall()
        cursor.close()
        conn.close()
        for item in history:
            if item['waktu_deteksi']:
                item['waktu_deteksi_format'] = item['waktu_deteksi'].strftime("%d %b %Y, %H:%M")
            item['image_url'] = f"/static/uploads/{item['file_citra']}"
        return jsonify({'status': 'success', 'data': history}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/admin/history/<int:id_riwayat>', methods=['DELETE'])
def delete_global_history(id_riwayat):
    if 'id_user' not in session or session.get('role') != 'admin':
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 403
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        cursor.execute("DELETE FROM riwayat_klasifikasi WHERE id_riwayat = %s", (id_riwayat,))
        conn.commit()
        cursor.close()
        conn.close()
        return jsonify({'status': 'success', 'message': 'Data berhasil dihapus'}), 200
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500

@app.route('/api/admin/users', methods=['GET', 'POST'])
def handle_users():
    if 'id_user' not in session or session.get('role') != 'admin':
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 403

    conn = get_db_connection()
    cursor = conn.cursor(dictionary=True)

    try:
        if request.method == 'GET':
            cursor.execute("SELECT id_user, nama_lengkap, username, role, status_akun FROM users ORDER BY id_user ASC")
            users = cursor.fetchall()
            return jsonify({'status': 'success', 'data': users}), 200

        elif request.method == 'POST':
            data = request.json
            cursor.execute("SELECT id_user FROM users WHERE username = %s", (data['username'],))
            if cursor.fetchone():
                return jsonify({'status': 'error', 'message': 'Username/No. WA sudah terdaftar!'}), 400

            sql = "INSERT INTO users (nama_lengkap, username, password, role, status_akun) VALUES (%s, %s, %s, %s, %s)"
            val = (data['nama_lengkap'], data['username'], data['password'], data['role'], data['status_akun'])
            cursor.execute(sql, val)
            conn.commit()
            return jsonify({'status': 'success', 'message': 'Pengguna baru berhasil ditambahkan.'}), 200
            
    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/admin/users/<int:id_target>', methods=['PUT', 'DELETE'])
def handle_single_user(id_target):
    if 'id_user' not in session or session.get('role') != 'admin':
        return jsonify({'status': 'error', 'message': 'Akses ditolak'}), 403

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        if request.method == 'PUT':
            data = request.json
            if data.get('password'):
                sql = "UPDATE users SET nama_lengkap=%s, username=%s, password=%s, role=%s, status_akun=%s WHERE id_user=%s"
                val = (data['nama_lengkap'], data['username'], data['password'], data['role'], data['status_akun'], id_target)
            else:
                sql = "UPDATE users SET nama_lengkap=%s, username=%s, role=%s, status_akun=%s WHERE id_user=%s"
                val = (data['nama_lengkap'], data['username'], data['role'], data['status_akun'], id_target)

            cursor.execute(sql, val)
            conn.commit()
            return jsonify({'status': 'success', 'message': 'Data pengguna berhasil diperbarui.'}), 200

        elif request.method == 'DELETE':
            if id_target == session['id_user']:
                return jsonify({'status': 'error', 'message': 'Anda tidak dapat menghapus akun Anda sendiri!'}), 400

            cursor.execute("DELETE FROM users WHERE id_user = %s", (id_target,))
            conn.commit()
            return jsonify({'status': 'success', 'message': 'Pengguna berhasil dihapus secara permanen.'}), 200

    except Exception as e:
        return jsonify({'status': 'error', 'message': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

if __name__ == '__main__':
    if not os.path.exists(app.config['UPLOAD_FOLDER']):
        os.makedirs(app.config['UPLOAD_FOLDER'])
    app.run(debug=True, host='0.0.0.0', port=5000)