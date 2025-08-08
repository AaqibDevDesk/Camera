document.addEventListener('DOMContentLoaded', function() {
    // DOM Elements
    const cameraFeed = document.getElementById('cameraFeed');
    const cameraView = document.getElementById('cameraView');
    const captureBtn = document.getElementById('captureBtn');
    const switchCameraBtn = document.getElementById('switchCameraBtn');
    const dualViewBtn = document.getElementById('dualViewBtn');
    const photoModeBtn = document.getElementById('photoModeBtn');
    const videoModeBtn = document.getElementById('videoModeBtn');
    const zoomInBtn = document.getElementById('zoomInBtn');
    const zoomOutBtn = document.getElementById('zoomOutBtn');
    const zoomLevel = document.getElementById('zoomLevel');
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsPanel = document.getElementById('settingsPanel');
    const closeSettingsBtn = document.getElementById('closeSettingsBtn');
    const recordingTimer = document.getElementById('recordingTimer');
    const timerDisplay = document.getElementById('timerDisplay');
    const galleryPreview = document.getElementById('galleryPreview');
    const lastMediaThumb = document.getElementById('lastMediaThumb');
    const flash = document.getElementById('flash');
    const resolutionInfo = document.getElementById('resolutionInfo');
    
    // Settings elements
    const videoQualitySelect = document.getElementById('videoQualitySelect');
    const frameRateSelect = document.getElementById('frameRateSelect');
    const photoQualitySelect = document.getElementById('photoQualitySelect');
    const flashModeSelect = document.getElementById('flashModeSelect');
    const showResolutionToggle = document.getElementById('showResolutionToggle');
    const gridLinesToggle = document.getElementById('gridLinesToggle');
    const saveToGalleryToggle = document.getElementById('saveToGalleryToggle');
    
    // App state
    let currentStream = null;
    let currentFacingMode = 'environment'; // 'user' for front, 'environment' for back
    let isDualView = false;
    let isVideoMode = false;
    let mediaRecorder = null;
    let recordedChunks = [];
    let recordingStartTime = null;
    let timerInterval = null;
    let currentZoom = 1;
    let maxZoom = 1;
    let lastMediaUrl = null;
    
    // Constraints for different video qualities
    const videoConstraints = {
        high: {
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            frameRate: { ideal: 30 }
        },
        medium: {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 }
        },
        low: {
            width: { ideal: 854 },
            height: { ideal: 480 },
            frameRate: { ideal: 24 }
        }
    };
    
    // Initialize the app
    init();
    
    function init() {
        // Load settings from localStorage
        loadSettings();
        
        // Set up event listeners
        setupEventListeners();
        
        // Start with back camera
        startCamera(currentFacingMode);
    }
    
    function loadSettings() {
        // Video settings
        const savedVideoQuality = localStorage.getItem('videoQuality') || 'high';
        videoQualitySelect.value = savedVideoQuality;
        
        const savedFrameRate = localStorage.getItem('frameRate') || '30';
        frameRateSelect.value = savedFrameRate;
        
        // Photo settings
        const savedPhotoQuality = localStorage.getItem('photoQuality') || 'high';
        photoQualitySelect.value = savedPhotoQuality;
        
        const savedFlashMode = localStorage.getItem('flashMode') || 'auto';
        flashModeSelect.value = savedFlashMode;
        
        // Advanced settings
        const showResolution = localStorage.getItem('showResolution') === 'true';
        showResolutionToggle.checked = showResolution;
        resolutionInfo.style.display = showResolution ? 'block' : 'none';
        
        const gridLines = localStorage.getItem('gridLines') === 'true';
        gridLinesToggle.checked = gridLines;
        if (gridLines) {
            cameraView.style.backgroundImage = 'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)';
            cameraView.style.backgroundSize = '20px 20px';
        }
        
        const saveToGallery = localStorage.getItem('saveToGallery') !== 'false';
        saveToGalleryToggle.checked = saveToGallery;
    }
    
    function setupEventListeners() {
        // Mode switching
        photoModeBtn.addEventListener('click', () => switchMode(false));
        videoModeBtn.addEventListener('click', () => switchMode(true));
        
        // Capture controls
        captureBtn.addEventListener('click', handleCapture);
        
        // Camera controls
        switchCameraBtn.addEventListener('click', switchCamera);
        dualViewBtn.addEventListener('click', toggleDualView);
        
        // Zoom controls
        zoomInBtn.addEventListener('click', () => adjustZoom(0.5));
        zoomOutBtn.addEventListener('click', () => adjustZoom(-0.5));
        
        // Settings
        settingsBtn.addEventListener('click', () => settingsPanel.classList.add('show'));
        closeSettingsBtn.addEventListener('click', () => settingsPanel.classList.remove('show'));
        
        // Settings changes
        videoQualitySelect.addEventListener('change', () => {
            localStorage.setItem('videoQuality', videoQualitySelect.value);
            restartCamera();
        });
        
        frameRateSelect.addEventListener('change', () => {
            localStorage.setItem('frameRate', frameRateSelect.value);
            restartCamera();
        });
        
        photoQualitySelect.addEventListener('change', () => {
            localStorage.setItem('photoQuality', photoQualitySelect.value);
        });
        
        flashModeSelect.addEventListener('change', () => {
            localStorage.setItem('flashMode', flashModeSelect.value);
        });
        
        showResolutionToggle.addEventListener('change', (e) => {
            localStorage.setItem('showResolution', e.target.checked);
            resolutionInfo.style.display = e.target.checked ? 'block' : 'none';
        });
        
        gridLinesToggle.addEventListener('change', (e) => {
            localStorage.setItem('gridLines', e.target.checked);
            if (e.target.checked) {
                cameraView.style.backgroundImage = 'linear-gradient(rgba(255,255,255,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.3) 1px, transparent 1px)';
                cameraView.style.backgroundSize = '20px 20px';
            } else {
                cameraView.style.backgroundImage = 'none';
            }
        });
        
        saveToGalleryToggle.addEventListener('change', (e) => {
            localStorage.setItem('saveToGallery', e.target.checked);
        });
        
        // Gallery preview click
        galleryPreview.addEventListener('click', () => {
            if (lastMediaUrl) {
                window.open(lastMediaUrl, '_blank');
            }
        });
    }
    
    async function startCamera(facingMode) {
        stopCamera();
        
        try {
            const constraints = {
                video: {
                    facingMode: facingMode,
                    ...videoConstraints[videoQualitySelect.value],
                    frameRate: { ideal: parseInt(frameRateSelect.value) }
                },
                audio: isVideoMode
            };
            
            const stream = await navigator.mediaDevices.getUserMedia(constraints);
            currentStream = stream;
            cameraFeed.srcObject = stream;
            
            // Get camera capabilities
            const videoTrack = stream.getVideoTracks()[0];
            const capabilities = videoTrack.getCapabilities();
            
            // Set up zoom
            if (capabilities.zoom) {
                maxZoom = capabilities.zoom.max || 4;
                currentZoom = 1;
                updateZoom();
            }
            
            // Update resolution info
            if (showResolutionToggle.checked) {
                const settings = videoTrack.getSettings();
                resolutionInfo.textContent = `${settings.width}x${settings.height} @ ${settings.frameRate}fps`;
            }
            
            // Apply current zoom
            applyZoom();
            
        } catch (err) {
            console.error('Error starting camera:', err);
            alert('Could not access the camera. Please make sure you have granted camera permissions.');
        }
    }
    
    function stopCamera() {
        if (currentStream) {
            currentStream.getTracks().forEach(track => track.stop());
            currentStream = null;
        }
        
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
            mediaRecorder.stop();
            mediaRecorder = null;
        }
        
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
        
        recordingTimer.classList.remove('show');
        captureBtn.classList.remove('video-recording');
    }
    
    function restartCamera() {
        startCamera(currentFacingMode);
    }
    
    function switchCamera() {
        currentFacingMode = currentFacingMode === 'user' ? 'environment' : 'user';
        cameraFeed.classList.toggle('front', currentFacingMode === 'user');
        startCamera(currentFacingMode);
    }
    
    function toggleDualView() {
        // This is a placeholder for dual view functionality
        // Note: Most mobile devices don't support accessing both cameras simultaneously
        alert('Dual view is not supported on most devices as they can\'t access both cameras at once.');
    }
    
    function switchMode(videoMode) {
        isVideoMode = videoMode;
        
        if (videoMode) {
            photoModeBtn.classList.remove('active');
            videoModeBtn.classList.add('active');
            captureBtn.innerHTML = '<i class="fas fa-video"></i>';
        } else {
            videoModeBtn.classList.remove('active');
            photoModeBtn.classList.add('active');
            captureBtn.innerHTML = '';
        }
        
        // Restart camera to enable/disable audio
        restartCamera();
    }
    
    function handleCapture() {
        if (isVideoMode) {
            if (mediaRecorder && mediaRecorder.state === 'recording') {
                // Stop recording
                mediaRecorder.stop();
                captureBtn.classList.remove('video-recording');
            } else {
                // Start recording
                startRecording();
                captureBtn.classList.add('video-recording');
            }
        } else {
            takePhoto();
        }
    }
    
    function takePhoto() {
        if (!currentStream) return;
        
        // Trigger flash effect if needed
        if (flashModeSelect.value === 'on' || 
            (flashModeSelect.value === 'auto' && isLowLight())) {
            triggerFlash();
        }
        
        const canvas = document.createElement('canvas');
        const video = cameraFeed;
        const settings = currentStream.getVideoTracks()[0].getSettings();
        
        canvas.width = settings.width;
        canvas.height = settings.height;
        
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        // Apply quality setting
        let quality = 1;
        switch (photoQualitySelect.value) {
            case 'medium': quality = 0.8; break;
            case 'low': quality = 0.6; break;
        }
        
        canvas.toBlob(blob => {
            const url = URL.createObjectURL(blob);
            lastMediaUrl = url;
            lastMediaThumb.src = url;
            galleryPreview.style.display = 'block';
            
            if (saveToGalleryToggle.checked) {
                saveToGallery(blob, 'photo');
            }
        }, 'image/jpeg', quality);
    }
    
    function startRecording() {
        if (!currentStream) return;
        
        recordedChunks = [];
        const options = { mimeType: 'video/webm;codecs=vp9' };
        
        try {
            mediaRecorder = new MediaRecorder(currentStream, options);
            
            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    recordedChunks.push(e.data);
                }
            };
            
            mediaRecorder.onstop = () => {
                const blob = new Blob(recordedChunks, { type: 'video/webm' });
                const url = URL.createObjectURL(blob);
                lastMediaUrl = url;
                
                // Create thumbnail
                createVideoThumbnail(blob).then(thumbUrl => {
                    lastMediaThumb.src = thumbUrl;
                    galleryPreview.style.display = 'block';
                });
                
                if (saveToGalleryToggle.checked) {
                    saveToGallery(blob, 'video');
                }
                
                clearInterval(timerInterval);
                timerInterval = null;
                recordingTimer.classList.remove('show');
            };
            
            mediaRecorder.start(100); // Collect data every 100ms
            
            // Start timer
            recordingStartTime = Date.now();
            recordingTimer.classList.add('show');
            updateTimer();
            timerInterval = setInterval(updateTimer, 1000);
            
        } catch (e) {
            console.error('MediaRecorder error:', e);
            alert('Error starting video recording. Your browser may not support this feature.');
        }
    }
    
    function updateTimer() {
        const elapsed = Math.floor((Date.now() - recordingStartTime) / 1000);
        const minutes = Math.floor(elapsed / 60).toString().padStart(2, '0');
        const seconds = (elapsed % 60).toString().padStart(2, '0');
        timerDisplay.textContent = `${minutes}:${seconds}`;
    }
    
    function triggerFlash() {
        flash.classList.add('active');
        setTimeout(() => {
            flash.classList.remove('active');
        }, 500);
    }
    
    function isLowLight() {
        // This is a simple approximation - in a real app you'd want more sophisticated detection
        const video = cameraFeed;
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        let brightness = 0;
        
        for (let i = 0; i < data.length; i += 4) {
            brightness += (data[i] + data[i+1] + data[i+2]) / 3;
        }
        
        brightness /= (data.length / 4);
        return brightness < 100; // Threshold for low light
    }
    
    function adjustZoom(amount) {
        currentZoom = Math.max(1, Math.min(maxZoom, currentZoom + amount));
        updateZoom();
        applyZoom();
    }
    
    function updateZoom() {
        zoomLevel.textContent = currentZoom.toFixed(1) + 'x';
    }
    
    function applyZoom() {
        if (!currentStream) return;
        
        const videoTrack = currentStream.getVideoTracks()[0];
        if (videoTrack && typeof videoTrack.applyConstraints === 'function') {
            videoTrack.applyConstraints({
                advanced: [{ zoom: currentZoom }]
            }).catch(err => {
                console.error('Error applying zoom:', err);
            });
        }
    }
    
    function createVideoThumbnail(videoBlob) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            video.src = URL.createObjectURL(videoBlob);
            video.addEventListener('loadedmetadata', () => {
                // Seek to 25% of the video duration
                video.currentTime = video.duration * 0.25;
            });
            
            video.addEventListener('seeked', () => {
                canvas.width = video.videoWidth;
                canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
                canvas.toBlob(blob => {
                    resolve(URL.createObjectURL(blob));
                }, 'image/jpeg', 0.7);
            });
        });
    }
    
    function saveToGallery(blob, type) {
        // In a real app, you would implement actual saving to device storage
        // This is just a placeholder as web apps have limited file system access
        
        const a = document.createElement('a');
        const url = URL.createObjectURL(blob);
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        const extension = type === 'photo' ? 'jpg' : 'webm';
        
        a.href = url;
        a.download = `camera-${timestamp}.${extension}`;
        a.click();
        
        setTimeout(() => {
            URL.revokeObjectURL(url);
        }, 100);
    }
});