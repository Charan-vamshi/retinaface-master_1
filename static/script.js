class FaceRecognitionUI {
    constructor() {
        this.isRunning = false;
        this.currentView = 'dashboard';
        this.init();
    }

    init() {
        this.startBtn = document.getElementById('startBtn');
        this.stopBtn = document.getElementById('stopBtn');
        this.videoFeed = document.getElementById('videoFeed');
        this.resultsContainer = document.getElementById('resultsContainer');
        this.liveStatus = document.getElementById('liveStatus');
        this.liveTodayCount = document.getElementById('liveTodayCount');

        if (this.startBtn) this.startBtn.addEventListener('click', () => this.startCamera());
        if (this.stopBtn) this.stopBtn.addEventListener('click', () => this.stopCamera());

        this.loadStats();
        this.statsInterval = setInterval(() => this.loadStats(), 5000);
        
        this.updateUI();
    }

    async loadStats() {
        try {
            const response = await fetch('/stats');
            const stats = await response.json();
            
            if (document.getElementById('todayCount')) document.getElementById('todayCount').textContent = stats.today_count;
            if (document.getElementById('dbSize')) document.getElementById('dbSize').textContent = stats.database_size;
            if (document.getElementById('unknownCount')) document.getElementById('unknownCount').textContent = stats.unknown_faces;
            if (document.getElementById('cameraStatus')) document.getElementById('cameraStatus').textContent = stats.camera_status;
            
            if (this.liveTodayCount) this.liveTodayCount.textContent = stats.today_count;
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    async startCamera() {
        try {
            const response = await fetch('/start_camera');
            const data = await response.json();
            
            if (data.status === 'started') {
                this.isRunning = true;
                if (this.liveStatus) this.liveStatus.textContent = 'Camera Active - Recognizing Faces';
                if (this.videoFeed) this.videoFeed.src = '/video_feed?' + new Date().getTime();
                this.startResultsPolling();
                this.updateUI();
            } else if (data.status === 'camera_error') {
                if (this.liveStatus) this.liveStatus.textContent = 'Error: Could not start camera';
            }
        } catch (error) {
            console.error('Error starting camera:', error);
            if (this.liveStatus) this.liveStatus.textContent = 'Error starting camera';
        }
    }

    async stopCamera() {
        try {
            const response = await fetch('/stop_camera');
            const data = await response.json();
            
            if (data.status === 'stopped') {
                this.isRunning = false;
                if (this.liveStatus) this.liveStatus.textContent = 'Camera Stopped';
                if (this.videoFeed) this.videoFeed.src = '';
                this.stopResultsPolling();
                this.updateUI();
                this.clearResults();
            }
        } catch (error) {
            console.error('Error stopping camera:', error);
        }
    }

    startResultsPolling() {
        this.resultsInterval = setInterval(() => {
            this.fetchResults();
        }, 1000);
    }

    stopResultsPolling() {
        if (this.resultsInterval) {
            clearInterval(this.resultsInterval);
        }
    }

    async fetchResults() {
        try {
            const response = await fetch('/recognition_results');
            const data = await response.json();
            this.displayResults(data.results);
            if (this.liveTodayCount) this.liveTodayCount.textContent = data.today_count;
        } catch (error) {
            console.error('Error fetching results:', error);
        }
    }

    displayResults(results) {
        if (!this.resultsContainer) return;
        
        if (results.length === 0) {
            this.resultsContainer.innerHTML = '<div class="no-results">No faces detected</div>';
            return;
        }

        this.resultsContainer.innerHTML = results.map(result => `
            <div class="result-item">
                <div class="result-name">${result.name}</div>
                <div class="result-confidence">${result.confidence}</div>
            </div>
        `).join('');
    }

    clearResults() {
        if (this.resultsContainer) {
            this.resultsContainer.innerHTML = '<div class="no-results">Camera not active</div>';
        }
    }

    updateUI() {
        if (this.startBtn) this.startBtn.disabled = this.isRunning;
        if (this.stopBtn) this.stopBtn.disabled = !this.isRunning;
    }
}

// Global functions for feature cards
function toggleCamera() {
    showCameraView();
}

function showCameraView() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const cameraSection = document.getElementById('cameraSection');
    
    if (!heroSection || !featuresGrid || !cameraSection) return;
    
    heroSection.classList.add('hidden');
    featuresGrid.classList.add('hidden');
    
    setTimeout(() => {
        heroSection.style.display = 'none';
        featuresGrid.style.display = 'none';
        cameraSection.style.display = 'block';
        cameraSection.classList.remove('hidden');
        cameraSection.classList.add('page-transition');
    }, 300);
}

function hideCamera() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const cameraSection = document.getElementById('cameraSection');
    
    if (!heroSection || !featuresGrid || !cameraSection) return;
    
    cameraSection.classList.add('hidden');
    
    setTimeout(() => {
        cameraSection.style.display = 'none';
        heroSection.style.display = 'block';
        featuresGrid.style.display = 'grid';
        heroSection.classList.remove('hidden');
        featuresGrid.classList.remove('hidden');
        heroSection.classList.add('page-transition');
        featuresGrid.classList.add('page-transition');
    }, 400);
}

function showRecognition() {
    showCameraView();
}

function downloadAttendance() {
    // Add ripple effect to the download button
    const button = event.target.closest('.feature-card');
    if (button) {
        const circle = document.createElement("span");
        const diameter = Math.max(button.clientWidth, button.clientHeight);
        const radius = diameter / 2;

        circle.style.width = circle.style.height = `${diameter}px`;
        circle.style.left = `${event.clientX - button.getBoundingClientRect().left - radius}px`;
        circle.style.top = `${event.clientY - button.getBoundingClientRect().top - radius}px`;
        circle.classList.add("ripple");

        const ripple = button.getElementsByClassName("ripple")[0];
        if (ripple) {
            ripple.remove();
        }

        button.appendChild(circle);
    }
    
    // Download after animation
    setTimeout(() => {
        window.open('/attendance.csv', '_blank');
    }, 300);
}

// Face Management Functions
function showFaceManagement() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const faceSection = document.getElementById('faceManagementSection');
    
    if (!heroSection || !featuresGrid || !faceSection) return;
    
    heroSection.classList.add('hidden');
    featuresGrid.classList.add('hidden');
    
    setTimeout(() => {
        heroSection.style.display = 'none';
        featuresGrid.style.display = 'none';
        faceSection.style.display = 'block';
        faceSection.classList.remove('hidden');
        faceSection.classList.add('page-transition');
        loadFacesList();
    }, 300);
}

function hideFaceManagement() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const faceSection = document.getElementById('faceManagementSection');
    
    if (!heroSection || !featuresGrid || !faceSection) return;
    
    faceSection.classList.add('hidden');
    
    setTimeout(() => {
        faceSection.style.display = 'none';
        heroSection.style.display = 'block';
        featuresGrid.style.display = 'grid';
        heroSection.classList.remove('hidden');
        featuresGrid.classList.remove('hidden');
        heroSection.classList.add('page-transition');
        featuresGrid.classList.add('page-transition');
    }, 400);
}

async function loadFacesList() {
    try {
        const response = await fetch('/api/faces');
        const faces = await response.json();
        
        const facesList = document.getElementById('facesList');
        const faceCount = document.getElementById('faceCount');
        
        if (faceCount) faceCount.textContent = faces.length;
        
        if (!facesList) return;
        
        if (faces.length === 0) {
            facesList.innerHTML = '<div class="no-faces">No people in database</div>';
            return;
        }
        
        facesList.innerHTML = faces.map(face => `
            <div class="face-item">
                <div class="face-name">${face.name}</div>
                <button class="delete-face-btn" onclick="deleteFace('${face.name}')">Delete</button>
            </div>
        `).join('');
    } catch (error) {
        console.error('Error loading faces:', error);
    }
}

async function addNewFace() {
    const nameInput = document.getElementById('personName');
    const imageInput = document.getElementById('faceImage');
    const messageDiv = document.getElementById('addFaceMessage');
    
    if (!nameInput || !imageInput || !messageDiv) return;
    
    const name = nameInput.value.trim();
    const imageFile = imageInput.files[0];
    
    if (!name) {
        showMessage('Please enter a name', 'error');
        return;
    }
    
    if (!imageFile) {
        showMessage('Please select an image', 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('name', name);
    formData.append('image', imageFile);
    
    try {
        const response = await fetch('/api/faces', {
            method: 'POST',
            body: formData
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage(result.message, 'success');
            nameInput.value = '';
            imageInput.value = '';
            loadFacesList();
        } else {
            showMessage(result.error, 'error');
        }
    } catch (error) {
        showMessage('Error adding face: ' + error, 'error');
    }
}

async function deleteFace(name) {
    if (!confirm(`Are you sure you want to delete ${name}?`)) {
        return;
    }
    
    try {
        const response = await fetch(`/api/faces?name=${encodeURIComponent(name)}`, {
            method: 'DELETE'
        });
        
        const result = await response.json();
        
        if (result.success) {
            showMessage(result.message, 'success');
            loadFacesList();
        } else {
            showMessage(result.error, 'error');
        }
    } catch (error) {
        showMessage('Error deleting face: ' + error, 'error');
    }
}

function showMessage(message, type) {
    const messageDiv = document.getElementById('addFaceMessage');
    if (!messageDiv) return;
    
    messageDiv.textContent = message;
    messageDiv.className = `message ${type}`;
    messageDiv.style.display = 'block';
    
    setTimeout(() => {
        messageDiv.style.display = 'none';
    }, 5000);
}

// Attendance Functions
function showAttendance() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const attendanceSection = document.getElementById('attendanceSection');
    
    if (!heroSection || !featuresGrid || !attendanceSection) return;
    
    heroSection.classList.add('hidden');
    featuresGrid.classList.add('hidden');
    
    setTimeout(() => {
        heroSection.style.display = 'none';
        featuresGrid.style.display = 'none';
        attendanceSection.style.display = 'block';
        attendanceSection.classList.remove('hidden');
        attendanceSection.classList.add('page-transition');
        loadTodayAttendance();
    }, 300);
}

function hideAttendance() {
    const heroSection = document.querySelector('.hero-section');
    const featuresGrid = document.querySelector('.features-grid');
    const attendanceSection = document.getElementById('attendanceSection');
    
    if (!heroSection || !featuresGrid || !attendanceSection) return;
    
    attendanceSection.classList.add('hidden');
    
    setTimeout(() => {
        attendanceSection.style.display = 'none';
        heroSection.style.display = 'block';
        featuresGrid.style.display = 'grid';
        heroSection.classList.remove('hidden');
        featuresGrid.classList.remove('hidden');
        heroSection.classList.add('page-transition');
        featuresGrid.classList.add('page-transition');
    }, 400);
}

async function loadTodayAttendance() {
    try {
        const [attendanceResponse, facesResponse] = await Promise.all([
            fetch('/attendance/today'),
            fetch('/api/faces')
        ]);
        
        const attendance = await attendanceResponse.json();
        const faces = await facesResponse.json();
        
        const attendanceList = document.getElementById('attendanceList');
        const attendanceCount = document.getElementById('attendanceCount');
        const totalPeople = document.getElementById('totalPeople');
        
        if (attendanceCount) attendanceCount.textContent = Object.keys(attendance).length;
        if (totalPeople) totalPeople.textContent = faces.length;
        
        if (!attendanceList) return;
        
        if (Object.keys(attendance).length === 0) {
            attendanceList.innerHTML = '<div class="no-attendance">No attendance records for today</div>';
            return;
        }
        
        attendanceList.innerHTML = Object.entries(attendance).map(([name, data]) => {
            const firstSeen = new Date(data.first_seen).toLocaleTimeString();
            return `
                <div class="attendance-item">
                    <div class="attendance-name">${name}</div>
                    <div class="attendance-time">Arrived: ${firstSeen}</div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading attendance:', error);
    }
}

// Add click effects to all feature cards
document.addEventListener('DOMContentLoaded', () => {
    const featureCards = document.querySelectorAll('.feature-card');
    
    featureCards.forEach(card => {
        card.addEventListener('click', function(e) {
            // Create ripple effect
            const circle = document.createElement("span");
            const diameter = Math.max(this.clientWidth, this.clientHeight);
            const radius = diameter / 2;

            circle.style.width = circle.style.height = `${diameter}px`;
            circle.style.left = `${e.clientX - this.getBoundingClientRect().left - radius}px`;
            circle.style.top = `${e.clientY - this.getBoundingClientRect().top - radius}px`;
            circle.classList.add("ripple");

            const ripple = this.getElementsByClassName("ripple")[0];
            if (ripple) {
                ripple.remove();
            }

            this.appendChild(circle);
        });
    });
    
    // Initialize the main UI
    new FaceRecognitionUI();
});