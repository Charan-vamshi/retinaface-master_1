import os
os.environ['TF_CPP_MIN_LOG_LEVEL'] = '3'
os.environ['TF_FORCE_GPU_ALLOW_GROWTH'] = 'true'
import cv2
import base64
import json
from flask import Flask, render_template, Response, jsonify, send_file, request
import threading
import time
from datetime import datetime, date
import csv
import glob
import shutil
from main import recognize_faces

app = Flask(__name__)

# Global variables
camera = None
is_running = False
current_results = {}
latest_frame = None
frame_lock = threading.Lock()
today_count = 0
today_attendance = {}

def load_today_count():
    global today_count, today_attendance
    try:
        today_str = date.today().isoformat()
        today_attendance = {}
        
        if os.path.exists('attendance.csv'):
            with open('attendance.csv', 'r') as f:
                reader = csv.reader(f)
                for row in reader:
                    if row[0] == today_str:
                        name = row[2]
                        if name not in today_attendance:
                            today_attendance[name] = {
                                'first_seen': row[1],
                                'last_seen': row[1],
                                'count': 1
                            }
                            today_count += 1
        else:
            today_count = 0
    except:
        today_count = 0
        today_attendance = {}

def save_attendance(name, confidence):
    global today_count, today_attendance
    timestamp = datetime.now()
    today_str = date.today().isoformat()
    time_str = timestamp.strftime("%H:%M:%S")
    
    if name not in today_attendance:
        today_attendance[name] = {
            'first_seen': timestamp.isoformat(),
            'last_seen': timestamp.isoformat(),
            'count': 1
        }
        today_count += 1
        
        with open('attendance.csv', 'a', newline='') as f:
            writer = csv.writer(f)
            writer.writerow([today_str, timestamp.isoformat(), name, confidence, "ENTRY"])
        
        print(f"✅ Attendance marked: {name} at {time_str}")

def save_unknown_face(frame, x, y, w, h):
    try:
        os.makedirs('unknown_faces', exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
        face_img = frame[y:y+h, x:x+w]
        filename = f"unknown_faces/face_{timestamp}.jpg"
        cv2.imwrite(filename, face_img)
        print(f"📸 Saved unknown face: {filename}")
    except Exception as e:
        print(f"Error saving unknown face: {e}")

class CameraStream:
    def __init__(self):
        self.cap = None
        self.is_running = False
        self.latest_frame = None
        
    def start(self):
        try:
            self.cap = cv2.VideoCapture(0)
            if not self.cap.isOpened():
                print("❌ Error: Could not open camera")
                return False
                
            self.cap.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            self.cap.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            self.cap.set(cv2.CAP_PROP_FPS, 30)
            self.is_running = True
            print("📷 Camera started successfully")
            
            # Start frame reading thread
            self.thread = threading.Thread(target=self._update_frame)
            self.thread.daemon = True
            self.thread.start()
            return True
            
        except Exception as e:
            print(f"❌ Camera error: {e}")
            return False
        
    def _update_frame(self):
        while self.is_running and self.cap:
            try:
                ret, frame = self.cap.read()
                if ret:
                    frame = cv2.resize(frame, (640, 480))
                    with frame_lock:
                        self.latest_frame = frame.copy()
                        global latest_frame
                        latest_frame = frame.copy()
                else:
                    print("⚠️ Failed to read frame from camera")
            except Exception as e:
                print(f"⚠️ Frame update error: {e}")
            time.sleep(0.03)  # ~30 FPS
        
    def stop(self):
        self.is_running = False
        if self.cap:
            self.cap.release()
            self.cap = None
        print("📷 Camera stopped")
        
    def get_frame(self):
        return self.latest_frame

def recognition_loop():
    global current_results, camera, today_count
    last_time = 0
    
    while camera and camera.is_running:
        current_time = time.time()
        
        if current_time - last_time > 2:
            frame = camera.get_frame()
            if frame is not None:
                try:
                    results = recognize_faces(frame)
                    
                    # Process results
                    for result in results.values():
                        x, y, w, h, name, confidence = result
                        if name == "unknown" or float(confidence.strip('%')) < 60:
                            save_unknown_face(frame, x, y, w, h)
                        else:
                            save_attendance(name, confidence)
                            print(f"✅ Recognized: {name} ({confidence})")
                    
                    current_results = results
                    last_time = current_time
                except Exception as e:
                    print(f"❌ Recognition error: {e}")
        
        time.sleep(0.1)

# Load initial count
load_today_count()

# Face Database Management
@app.route('/api/faces', methods=['GET', 'POST', 'DELETE'])
def manage_faces():
    if request.method == 'GET':
        faces = []
        if os.path.exists('face_database'):
            for file in os.listdir('face_database'):
                if file.lower().endswith(('.jpg', '.jpeg', '.png')):
                    name = os.path.splitext(file)[0]
                    faces.append({
                        'name': name,
                        'filename': file,
                        'path': f'face_database/{file}'
                    })
        return jsonify(faces)
    
    elif request.method == 'POST':
        try:
            name = request.form.get('name')
            file = request.files.get('image')
            
            if not name or not file:
                return jsonify({'error': 'Name and image required'}), 400
            
            os.makedirs('face_database', exist_ok=True)
            
            filename = f"{name}.jpg"
            filepath = os.path.join('face_database', filename)
            file.save(filepath)
            
            return jsonify({'success': True, 'message': f'Face {name} added successfully'})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
    
    elif request.method == 'DELETE':
        try:
            name = request.args.get('name')
            if not name:
                return jsonify({'error': 'Name required'}), 400
            
            deleted = False
            for ext in ['.jpg', '.jpeg', '.png']:
                filepath = os.path.join('face_database', f"{name}{ext}")
                if os.path.exists(filepath):
                    os.remove(filepath)
                    deleted = True
            
            if deleted:
                return jsonify({'success': True, 'message': f'Face {name} deleted successfully'})
            else:
                return jsonify({'error': 'Face not found'}), 404
        except Exception as e:
            return jsonify({'error': str(e)}), 500

@app.route('/')
def index():
    return render_template('index.html')

def generate_frames():
    global camera
    while camera and camera.is_running:
        frame = camera.get_frame()
        if frame is not None:
            try:
                # Encode the frame
                ret, buffer = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 80])
                if ret:
                    frame_bytes = buffer.tobytes()
                    yield (b'--frame\r\n'
                           b'Content-Type: image/jpeg\r\n\r\n' + frame_bytes + b'\r\n')
            except Exception as e:
                print(f"⚠️ Frame encoding error: {e}")
        time.sleep(0.033)  # ~30 FPS

@app.route('/video_feed')
def video_feed():
    return Response(generate_frames(),
                    mimetype='multipart/x-mixed-replace; boundary=frame')

@app.route('/recognition_results')
def recognition_results():
    global current_results, today_count
    results_list = []
    
    for result in current_results.values():
        x, y, w, h, name, confidence = result
        results_list.append({
            'name': name,
            'confidence': confidence,
            'position': f"({x}, {y})"
        })
    
    return jsonify({
        'results': results_list,
        'today_count': today_count,
        'attendance': today_attendance
    })

@app.route('/stats')
def get_stats():
    global today_count
    try:
        unknown_count = len(glob.glob('unknown_faces/*.jpg'))
        total_faces = len(os.listdir('face_database')) if os.path.exists('face_database') else 0
    except:
        unknown_count = 0
        total_faces = 0
    
    return jsonify({
        'today_count': today_count,
        'unknown_faces': unknown_count,
        'camera_status': 'active' if is_running else 'inactive',
        'database_size': total_faces,
        'attendance_today': len(today_attendance)
    })

@app.route('/attendance.csv')
def download_attendance():
    return send_file('attendance.csv', as_attachment=True)

@app.route('/attendance/today')
def get_today_attendance():
    global today_attendance
    return jsonify(today_attendance)

@app.route('/start_camera')
def start_camera():
    global camera, is_running
    if not is_running:
        camera = CameraStream()
        success = camera.start()
        if success:
            is_running = True
            thread = threading.Thread(target=recognition_loop)
            thread.daemon = True
            thread.start()
            return jsonify({'status': 'started'})
        else:
            return jsonify({'status': 'camera_error'})
    return jsonify({'status': 'already_running'})

@app.route('/stop_camera')
def stop_camera():
    global camera, is_running
    if is_running and camera:
        camera.stop()
        is_running = False
        current_results.clear()
        return jsonify({'status': 'stopped'})
    return jsonify({'status': 'not_running'})

if __name__ == '__main__':
    print("🚀 Face Recognition Web UI Starting...")
    print("📊 Features: Live Camera, Attendance Tracking, Face Management")
    print("🌐 Open: http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)