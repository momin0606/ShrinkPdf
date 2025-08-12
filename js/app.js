// Global variables
let files = [];
let compressedFiles = [];
let isCompressing = false; // Add flag to prevent multiple compression runs
let processingFiles = new Set(); // Track files currently being processed
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB in bytes (increased for PDFs)
const MAX_FILES = 10; // Maximum number of files allowed

// DOM elements - will be initialized after DOM loads
let uploadArea, fileInput, filesSection, filesList, compressBtn, resultsSection, resultsList, downloadAllBtn, qualitySlider, qualityValue, fileCount, uploadBtn, settingsSection, optimizeWeb, removeMetadata;

// Initialize the app
document.addEventListener('DOMContentLoaded', function() {
    console.log('DOM loaded, initializing app...');
    
    // Small delay to ensure DOM is fully ready
    setTimeout(function() {
        initializeApp();
    }, 100);
});

function initializeApp() {
    // Initialize DOM elements
    uploadArea = document.getElementById('uploadArea');
    fileInput = document.getElementById('fileInput');
    filesSection = document.getElementById('filesSection');
    filesList = document.getElementById('filesList');
    compressBtn = document.getElementById('compressBtn');
    resultsSection = document.getElementById('resultsSection');
    resultsList = document.getElementById('resultsList');
    downloadAllBtn = document.getElementById('downloadAllBtn');
    qualitySlider = document.getElementById('quality');
    qualityValue = document.getElementById('qualityValue');
    fileCount = document.getElementById('fileCount');
    uploadBtn = document.getElementById('uploadBtn');
    settingsSection = document.getElementById('settingsSection');
    optimizeWeb = document.getElementById('optimizeWeb');
    removeMetadata = document.getElementById('removeMetadata');
    
    // Ensure file input has correct attributes
    if (fileInput) {
        fileInput.multiple = true;
        fileInput.accept = 'application/pdf';
        console.log('File input initialized with multiple:', fileInput.multiple);
    }
    
    // Check if all required elements exist
    const requiredElements = {
        'uploadArea': uploadArea,
        'fileInput': fileInput,
        'filesSection': filesSection,
        'filesList': filesList,
        'compressBtn': compressBtn,
        'resultsSection': resultsSection,
        'resultsList': resultsList,
        'downloadAllBtn': downloadAllBtn,
        'qualitySlider': qualitySlider,
        'qualityValue': qualityValue,
        'fileCount': fileCount,
        'uploadBtn': uploadBtn,
        'settingsSection': settingsSection,
        'optimizeWeb': optimizeWeb,
        'removeMetadata': removeMetadata
    };
    
    const missingElements = [];
    for (const [name, element] of Object.entries(requiredElements)) {
        if (!element) {
            missingElements.push(name);
            console.error(`Missing element: ${name}`);
        }
    }
    
    if (missingElements.length > 0) {
        console.error('Missing elements:', missingElements);
        showNotification(`Error: Missing elements: ${missingElements.join(', ')}`, 'error');
        return;
    }
    
    console.log('All elements found, initializing event listeners...');
    initializeEventListeners();
    updateQualityDisplay();
    initializeToggleSwitches();
    console.log('App initialization complete');
}

function initializeEventListeners() {
    console.log('Initializing event listeners...');
    
    if (fileInput) {
        console.log('Adding change listener to fileInput');
        fileInput.addEventListener('change', handleFileSelect);
    } else {
        console.error('fileInput not found for change listener');
    }
    
    if (uploadArea) {
        console.log('Adding listeners to uploadArea');
        uploadArea.addEventListener('dragover', handleDragOver);
        uploadArea.addEventListener('dragleave', handleDragLeave);
        uploadArea.addEventListener('drop', handleDrop);
    } else {
        console.error('uploadArea not found for listeners');
    }
    
    if (uploadBtn) {
        console.log('Adding click listener to uploadBtn');
        uploadBtn.addEventListener('click', handleUploadClick);
    } else {
        console.error('uploadBtn not found for click listener');
    }
    
    if (qualitySlider) {
        console.log('Adding input listener to qualitySlider');
        qualitySlider.addEventListener('input', updateQualityDisplay);
    } else {
        console.error('qualitySlider not found for input listener');
    }
    
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', switchTab);
    });
    document.querySelectorAll('.preset-item').forEach(preset => {
        preset.addEventListener('click', selectPreset);
    });
    document.querySelectorAll('.toggle-switch input[type="checkbox"]').forEach(input => {
        input.addEventListener('change', function(e) {
            const toggleSwitch = e.target.closest('.toggle-switch');
            if (e.target.checked) {
                toggleSwitch.classList.add('checked');
            } else {
                toggleSwitch.classList.remove('checked');
            }
            setDownloadAllToCompress();
        });
    });
    
    if (compressBtn) {
        console.log('Adding click listener to compressBtn');
        compressBtn.addEventListener('click', compressAllFiles);
    } else {
        console.error('compressBtn not found for click listener');
    }
    
    if (downloadAllBtn) {
        console.log('Adding click listener to downloadAllBtn');
        downloadAllBtn.addEventListener('click', function() {
            if (downloadAllBtn.textContent === 'Compress Files') {
                compressAllFiles();
            } else {
                downloadAllFiles();
            }
        });
    } else {
        console.error('downloadAllBtn not found for click listener');
    }
    
    console.log('Event listeners initialization complete');
}

function handleFileSelect(event) {
    console.log('=== File Selection Event ===');
    console.log('Event target:', event.target);
    console.log('Event type:', event.type);
    console.log('Files length:', event.target.files ? event.target.files.length : 'No files');
    console.log('Selected files:', event.target.files);
    console.log('File input multiple attribute:', event.target.multiple);
    console.log('File input accept attribute:', event.target.accept);
    
    if (!event.target.files || event.target.files.length === 0) {
        console.log('No files selected');
        return;
    }
    
    const selectedFiles = Array.from(event.target.files);
    console.log('Selected files array:', selectedFiles);
    console.log('Files to process:', selectedFiles.map(f => ({ name: f.name, size: f.size, type: f.type })));
    
    // Process the files first
    validateAndAddFiles(selectedFiles);
    
    // Don't clear the input value immediately to allow multiple selections
    // event.target.value = '';
    console.log('File input value preserved for multiple selections');
}

function handleDragOver(event) {
    event.preventDefault();
    uploadArea.classList.add('dragover');
}

function handleDragLeave(event) {
    event.preventDefault();
    uploadArea.classList.remove('dragover');
}

function handleDrop(event) {
    event.preventDefault();
    uploadArea.classList.remove('dragover');
    if (files.length >= MAX_FILES) {
        showNotification(`Maximum ${MAX_FILES} files allowed. Please remove some files first.`, 'error');
        return;
    }
    const droppedFiles = Array.from(event.dataTransfer.files);
    validateAndAddFiles(droppedFiles);
}

function validateAndAddFiles(newFiles) {
    console.log('validateAndAddFiles called with:', newFiles);
    const validFiles = [];
    const errors = [];
    
    if (files.length + newFiles.length > MAX_FILES) {
        const canAdd = MAX_FILES - files.length;
        if (canAdd <= 0) {
            showNotification(`Maximum ${MAX_FILES} files allowed. Please remove some files first.`, 'error');
            return;
        } else {
            errors.push(`Only ${canAdd} more file(s) can be added (${MAX_FILES} file limit)`);
            newFiles = newFiles.slice(0, canAdd);
        }
    }
    
    newFiles.forEach(file => {
        console.log('Processing file:', file.name, 'Type:', file.type, 'Size:', file.size);
        
        if (file.type !== 'application/pdf') {
            errors.push(`${file.name}: Not a PDF file`);
            return;
        }
        if (file.size > MAX_FILE_SIZE) {
            errors.push(`${file.name}: File size exceeds 50MB limit`);
            return;
        }
        
        // Check for duplicates by name (case-insensitive) and size
        const isDuplicate = files.some(existingFile =>
            existingFile.name.toLowerCase() === file.name.toLowerCase() && existingFile.size === file.size
        );
        
        // Also check if file with same name was already compressed
        const wasAlreadyCompressed = compressedFiles.some(cf => 
            cf.original.name.toLowerCase() === file.name.toLowerCase()
        );
        
        if (isDuplicate) {
            errors.push(`${file.name}: File already added`);
            return;
        }
        
        // Check if file with same name exists in current files list
        const sameNameExists = files.some(existingFile =>
            existingFile.name.toLowerCase() === file.name.toLowerCase()
        );
        
        if (sameNameExists) {
            errors.push(`${file.name}: File with same name already exists`);
            return;
        }
        
        if (wasAlreadyCompressed) {
            console.log(`File ${file.name} was already compressed, adding to files list but marking as compressed`);
            // Don't add to compressedFiles again - just mark it as already processed
        }
        
        validFiles.push(file);
    });
    
    console.log('Valid files:', validFiles);
    console.log('Errors:', errors);
    
    if (errors.length > 0) {
        const errorMessage = errors.slice(0, 3).join('\n');
        const remainingErrors = errors.length > 3 ? `\n... and ${errors.length - 3} more errors` : '';
        showNotification(errorMessage + remainingErrors, 'error');
    }
    
    if (validFiles.length > 0) {
        // Don't clear compressed files cache - keep track of what's already compressed
        console.log('New files added, keeping compressed files cache');
        
        files = [...files, ...validFiles];
        updateFilesList();
        showSettingsSection();
        showFilesSection();
        
        // If there are compressed files, also show results
        if (compressedFiles.length > 0) {
            showResults();
        }
        
        showNotification(`${validFiles.length} file(s) added successfully`, 'success');
    }
}

function addFiles(newFiles) {
    validateAndAddFiles(newFiles);
}

function updateFilesList() {
    filesList.innerHTML = '';
    files.forEach((file, index) => {
        const fileItem = createFileItem(file, index);
        filesList.appendChild(fileItem);
    });
    updateFileCount();
    updateUploadButton();
    updateCompressionStatus();
}

function createFileItem(file, index) {
    const fileItem = document.createElement('div');
    fileItem.className = 'file-item';
    
    // Check if file is already compressed (by name and size)
    const isCompressed = compressedFiles.some(cf => 
        cf.original.name.toLowerCase() === file.name.toLowerCase() && 
        cf.original.size === file.size
    );
    
    const preview = document.createElement('div');
    preview.className = 'file-preview pdf-preview';
    preview.innerHTML = `
        <svg width="60" height="80" viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="60" height="80" rx="4" fill="#e74c3c"/>
            <text x="30" y="45" text-anchor="middle" fill="white" font-family="Arial" font-size="12" font-weight="bold">PDF</text>
            <text x="30" y="60" text-anchor="middle" fill="white" font-family="Arial" font-size="8">${file.name.split('.')[0].substring(0, 8)}</text>
        </svg>
    `;
    
    const info = document.createElement('div');
    info.className = 'file-info';
    
    const name = document.createElement('div');
    name.className = 'file-name';
    name.textContent = file.name;
    
    // Add compression status indicator
    if (isCompressed) {
        const status = document.createElement('div');
        status.className = 'compression-status';
        status.innerHTML = '<span class="status-badge compressed">✓ Compressed</span>';
        info.appendChild(status);
    }
    
    const removeBtn = document.createElement('button');
    removeBtn.className = 'remove-btn';
    removeBtn.innerHTML = '×';
    removeBtn.title = 'Remove file';
    removeBtn.onclick = () => removeFile(index);
    
    info.appendChild(name);
    fileItem.appendChild(preview);
    fileItem.appendChild(info);
    fileItem.appendChild(removeBtn);
    return fileItem;
}

function removeFile(index) {
    const removedFile = files[index];
    
    // Check if the removed file was compressed
    const wasCompressed = compressedFiles.some(cf => 
        cf.original.name.toLowerCase() === removedFile.name.toLowerCase() && 
        cf.original.size === removedFile.size
    );
    
    // Remove from files array
    files.splice(index, 1);
    
    // If it was compressed, also remove from compressedFiles
    if (wasCompressed) {
        const compressedIndex = compressedFiles.findIndex(cf => 
            cf.original.name.toLowerCase() === removedFile.name.toLowerCase() && 
            cf.original.size === removedFile.size
        );
        if (compressedIndex !== -1) {
            compressedFiles.splice(compressedIndex, 1);
        }
    }
    
    updateFilesList();
    
    // Update UI sections
    if (files.length === 0) {
        filesSection.style.display = 'none';
        resultsSection.style.display = 'none';
    } else {
        // If there are still compressed files, show results
        if (compressedFiles.length > 0) {
            showResults();
        }
    }
    
    showNotification('File removed', 'success');
}

function updateFileCount() {
    fileCount.textContent = `${files.length} / ${MAX_FILES} files`;
    if (files.length >= MAX_FILES) {
        fileCount.style.color = '#dc3545';
        fileCount.style.fontWeight = 'bold';
    } else if (files.length >= MAX_FILES * 0.8) {
        fileCount.style.color = '#ffc107';
        fileCount.style.fontWeight = 'bold';
    } else {
        fileCount.style.color = '#666';
        fileCount.style.fontWeight = 'normal';
    }
}

function updateUploadButton() {
    if (files.length >= MAX_FILES) {
        uploadBtn.disabled = true;
        uploadBtn.textContent = 'File Limit Reached';
        uploadBtn.style.opacity = '0.6';
        uploadBtn.style.cursor = 'not-allowed';
    } else {
        uploadBtn.disabled = false;
        uploadBtn.textContent = 'Choose Files';
        uploadBtn.style.opacity = '1';
        uploadBtn.style.cursor = 'pointer';
    }
}

function switchTab(event) {
    const targetTab = event.target.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.remove('active'));
    document.getElementById(targetTab + 'Tab').classList.add('active');
    if (targetTab === 'advanced') {
        deselectAllPresets();
    } else if (targetTab === 'presets') {
        updatePresetSelection(parseInt(qualitySlider.value));
    }
}

function selectPreset(event) {
    const presetsTab = document.getElementById('presetsTab');
    if (!presetsTab.classList.contains('active')) return;
    const quality = parseInt(event.currentTarget.dataset.quality);
    document.querySelectorAll('.preset-item').forEach(item => item.classList.remove('selected'));
    event.currentTarget.classList.add('selected');
    qualitySlider.value = quality;
    updateQualityDisplay();
    showNotification(`Preset selected: ${quality}% quality`, 'success');
    setDownloadAllToCompress();
}

function updatePresetSelection(quality) {
    const presets = [20, 40, 60, 80, 95];
    let closestPreset = presets[0];
    let minDifference = Math.abs(quality - closestPreset);
    presets.forEach(preset => {
        const difference = Math.abs(quality - preset);
        if (difference < minDifference) {
            minDifference = difference;
            closestPreset = preset;
        }
    });
    document.querySelectorAll('.preset-item').forEach(item => {
        item.classList.remove('selected');
        if (parseInt(item.dataset.quality) === closestPreset) {
            item.classList.add('selected');
        }
    });
}

function deselectAllPresets() {
    document.querySelectorAll('.preset-item').forEach(item => item.classList.remove('selected'));
}

function showSettingsSection() {
    settingsSection.style.display = 'block';
}

function handleUploadClick(event) {
    console.log('=== Upload Button Click ===');
    event.preventDefault();
    event.stopPropagation();
    console.log('Upload button clicked');
    console.log('File input element:', fileInput);
    console.log('File input exists:', !!fileInput);
    console.log('File input multiple attribute:', fileInput ? fileInput.multiple : 'N/A');
    console.log('File input accept attribute:', fileInput ? fileInput.accept : 'N/A');
    
    if (fileInput) {
        console.log('Triggering file input click');
        try {
            // Ensure multiple attribute is set
            fileInput.multiple = true;
            fileInput.accept = 'application/pdf';
            
            // Use a more reliable method to trigger file selection
            const clickEvent = new MouseEvent('click', {
                view: window,
                bubbles: true,
                cancelable: true
            });
            fileInput.dispatchEvent(clickEvent);
            console.log('File input click event dispatched');
        } catch (error) {
            console.error('Error triggering file input click:', error);
            // Fallback: create a temporary file input
            createTemporaryFileInput();
        }
    } else {
        console.error('File input element not found!');
        // Fallback: create a temporary file input
        createTemporaryFileInput();
    }
}

function createTemporaryFileInput() {
    console.log('Creating temporary file input as fallback');
    const tempFileInput = document.createElement('input');
    tempFileInput.type = 'file';
    tempFileInput.accept = 'application/pdf';
    tempFileInput.multiple = true;
    tempFileInput.style.display = 'none';
    
    tempFileInput.addEventListener('change', function(e) {
        console.log('Temporary file input change event');
        handleFileSelect(e);
        // Remove the temporary input
        document.body.removeChild(tempFileInput);
    });
    
    document.body.appendChild(tempFileInput);
    tempFileInput.click();
    showNotification('Warning: Using fallback file input', 'warning');
}

function handleToggleChange(event) {
    const toggleSwitch = event.target.closest('.toggle-switch');
    if (event.target.checked) {
        toggleSwitch.classList.add('checked');
    } else {
        toggleSwitch.classList.remove('checked');
    }
    setDownloadAllToCompress();
}

function initializeToggleSwitches() {
    document.querySelectorAll('.toggle-switch input[type="checkbox"]').forEach(input => {
        const toggleSwitch = input.closest('.toggle-switch');
        if (input.checked) {
            toggleSwitch.classList.add('checked');
        } else {
            toggleSwitch.classList.remove('checked');
        }
    });
}

function showResults() {
    resultsList.innerHTML = '';
    compressedFiles.forEach(({ original, compressed, index }) => {
        const resultItem = createComparisonRow(original, compressed, index);
        resultsList.appendChild(resultItem);
    });
    
    // Show both sections together when there are compressed files
    if (compressedFiles.length > 0) {
        resultsSection.style.display = 'block';
        filesSection.style.display = 'block';
    } else {
        resultsSection.style.display = 'none';
        filesSection.style.display = 'block';
    }
    
    // Update compression status display
    updateCompressionStatus();
    
    setDownloadAllToDownload();
}

function showFilesSection() {
    // Only hide results if there are no compressed files
    if (compressedFiles.length === 0) {
        resultsSection.style.display = 'none';
    }
    filesSection.style.display = 'block';
}

function updateQualityDisplay() {
    qualityValue.textContent = `${qualitySlider.value}%`;
    const advancedTab = document.getElementById('advancedTab');
    if (!advancedTab.classList.contains('active')) {
        updatePresetSelection(parseInt(qualitySlider.value));
    } else {
        deselectAllPresets();
    }
    setDownloadAllToCompress();
}

function compressAllFiles() {
    if (files.length === 0) {
        showNotification('No files to compress', 'error');
        return;
    }
    
    if (isCompressing) {
        showNotification('Compression already in progress', 'warning');
        return;
    }
    
    isCompressing = true;
    compressBtn.disabled = true;
    compressBtn.innerHTML = '<span class="loading"></span> Compressing...';
    
    const compressionLevel = parseInt(qualitySlider.value);
    const optimizeForWebFlag = optimizeWeb.checked;
    const removeMetadataFlag = removeMetadata.checked;
    
    // Filter out already compressed files (check by name and size)
    const filesToCompress = files.filter((file, index) => {
        const alreadyCompressed = compressedFiles.some(cf => 
            cf.original.name.toLowerCase() === file.name.toLowerCase() && 
            cf.original.size === file.size
        );
        if (alreadyCompressed) {
            console.log(`File ${file.name} already compressed, skipping`);
        }
        return !alreadyCompressed;
    });
    
    console.log(`Total files: ${files.length}, Already compressed: ${files.length - filesToCompress.length}, To compress: ${filesToCompress.length}`);
    
    if (filesToCompress.length === 0) {
        showNotification('All files are already compressed!', 'info');
        // Show results for already compressed files
        if (compressedFiles.length > 0) {
            showResults();
        }
        isCompressing = false;
        compressBtn.disabled = false;
        compressBtn.textContent = 'Compress All Files';
        return;
    }
    
    // Clear any stale processing files
    processingFiles.clear();
    
    let processedCount = 0;
    const totalFiles = filesToCompress.length;
    
    // Show progress notification
    showNotification(`Starting compression of ${totalFiles} files...`, 'info');
    
    filesToCompress.forEach((file, index) => {
        // Double-check that file hasn't been compressed while we were waiting
        if (compressedFiles.some(cf => 
            cf.original.name.toLowerCase() === file.name.toLowerCase() && 
            cf.original.size === file.size
        )) {
            console.log(`File ${file.name} was compressed while waiting, skipping`);
            processedCount++;
            if (processedCount === totalFiles) {
                showResults();
                compressBtn.disabled = false;
                compressBtn.textContent = 'Compress All Files';
                isCompressing = false;
                updateCompressionStatus();
                showNotification(`All files compressed successfully!`, 'success');
            }
            return;
        }
        
        // Check if file is already being processed
        const fileKey = `${file.name.toLowerCase()}-${file.size}`;
        if (processingFiles.has(fileKey)) {
            console.log(`File ${file.name} is already being processed, skipping`);
            processedCount++;
            if (processedCount === totalFiles) {
                showResults();
                compressBtn.disabled = false;
                compressBtn.textContent = 'Compress All Files';
                isCompressing = false;
                updateCompressionStatus();
                showNotification(`All files compressed successfully!`, 'success');
            }
            return;
        }
        
        // Mark file as being processed
        processingFiles.add(fileKey);
        
        compressPDF(file, compressionLevel, optimizeForWebFlag, removeMetadataFlag)
            .then(compressedFile => {
                // Remove from processing set
                const fileKey = `${file.name.toLowerCase()}-${file.size}`;
                processingFiles.delete(fileKey);
                
                compressedFiles.push({ original: file, compressed: compressedFile, index: files.indexOf(file) });
                processedCount++;
                
                // Update progress
                const progress = Math.round((processedCount / totalFiles) * 100);
                showNotification(`Compressed ${processedCount}/${totalFiles} files (${progress}%)`, 'info');
                
                if (processedCount === totalFiles) {
                    showResults();
                    compressBtn.disabled = false;
                    compressBtn.textContent = 'Compress All Files';
                    isCompressing = false;
                    updateCompressionStatus();
                    showNotification(`All files compressed successfully!`, 'success');
                }
            })
            .catch(error => {
                // Remove from processing set
                const fileKey = `${file.name.toLowerCase()}-${file.size}`;
                processingFiles.delete(fileKey);
                
                console.error('Compression error:', error);
                showNotification(`Failed to compress ${file.name}: ${error.message}`, 'error');
                processedCount++;
                
                if (processedCount === totalFiles) {
                    compressBtn.disabled = false;
                    compressBtn.textContent = 'Compress All Files';
                    isCompressing = false;
                    updateCompressionStatus();
                    showNotification(`Compression completed with ${totalFiles - processedCount} errors`, 'warning');
                }
            });
    });
}

async function compressPDF(file, compressionLevel, optimizeForWeb, removeMetadata) {
    try {
        console.log(`Starting backend compression for: ${file.name}`);
        console.log(`Compression level: ${compressionLevel}`);

        // Create FormData for the API request
        const formData = new FormData();
        formData.append('pdf', file);
        formData.append('compressionLevel', compressionLevel);

        // Show loading state
        showNotification('Compressing PDF...', 'info');

        // Make API call to backend
        const response = await fetch('/api/compress', {
            method: 'POST',
            body: formData
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || 'Compression failed');
        }

        const result = await response.json();
        
        if (!result.success) {
            throw new Error(result.error || 'Compression failed');
        }

        console.log('Backend compression successful:', result);

        // Download the compressed file from the backend
        const downloadResponse = await fetch(`${result.compressedFile.downloadUrl}`);
        if (!downloadResponse.ok) {
            throw new Error('Failed to download compressed file');
        }

        const compressedBlob = await downloadResponse.blob();
        
        // Create a new File object from the compressed blob
        const compressedFile = new File([compressedBlob], result.compressedFile.name.replace(/^compressed-/, ''), {
            type: 'application/pdf',
            lastModified: Date.now()
        });

        const originalSize = result.originalFile.size;
        const compressedSize = result.compressedFile.size;
        const actualReduction = result.compression.ratio;
        
        console.log(`Compression complete:`);
        console.log(`Original size: ${formatFileSize(originalSize)}`);
        console.log(`Compressed size: ${formatFileSize(compressedSize)}`);
        console.log(`Compression ratio: ${actualReduction}%`);
        
        showNotification(`Compression complete! ${actualReduction}% reduction achieved`, 'success');
        
        return compressedFile;
        
    } catch (error) {
        console.error('PDF compression failed:', error);
        showNotification(`Compression failed: ${error.message}`, 'error');
        throw new Error('PDF compression failed: ' + error.message);
    }
}

function createComparisonRow(original, compressed, index) {
    const row = document.createElement('div');
    row.className = 'comparison-row';
    
    const originalInfo = document.createElement('div');
    originalInfo.className = 'file-info original';
    originalInfo.innerHTML = `
        <div class="file-preview pdf-preview">
            <svg width="40" height="50" viewBox="0 0 40 50" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="40" height="50" rx="3" fill="#e74c3c"/>
                <text x="20" y="28" text-anchor="middle" fill="white" font-family="Arial" font-size="8" font-weight="bold">PDF</text>
            </svg>
        </div>
        <div class="file-details">
            <div class="file-name">${original.name}</div>
            <div class="file-size">${formatFileSize(original.size)}</div>
        </div>
    `;
    
    const compressedInfo = document.createElement('div');
    compressedInfo.className = 'file-info compressed';
    compressedInfo.innerHTML = `
        <div class="file-preview pdf-preview">
            <svg width="40" height="50" viewBox="0 0 40 50" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect width="40" height="50" rx="3" fill="#27ae60"/>
                <text x="20" y="28" text-anchor="middle" fill="white" font-family="Arial" font-size="8" font-weight="bold">PDF</text>
            </svg>
        </div>
        <div class="file-details">
            <div class="file-name">${compressed.name}</div>
            <div class="file-size">${formatFileSize(compressed.size)}</div>
        </div>
    `;
    
    const compressionInfo = document.createElement('div');
    compressionInfo.className = 'compression-info';
    const reduction = ((original.size - compressed.size) / original.size * 100).toFixed(1);
    compressionInfo.innerHTML = `
        <div class="reduction">-${reduction}%</div>
        <div class="savings">${formatFileSize(original.size - compressed.size)} saved</div>
    `;
    
    const downloadBtn = document.createElement('button');
    downloadBtn.className = 'download-btn';
    downloadBtn.textContent = 'Download';
    downloadBtn.onclick = () => downloadFile(compressed, index);
    
    row.appendChild(originalInfo);
    row.appendChild(compressedInfo);
    row.appendChild(compressionInfo);
    row.appendChild(downloadBtn);
    
    return row;
}

function downloadFile(file, index) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showNotification('File downloaded successfully', 'success');
}

function downloadAllFiles() {
    if (compressedFiles.length === 0) {
        showNotification('No files to download', 'error');
        return;
    }
    
    const zip = new JSZip();
    compressedFiles.forEach(({ compressed }) => {
        zip.file(compressed.name, compressed);
    });
    
    zip.generateAsync({ type: 'blob' }).then(content => {
        const url = URL.createObjectURL(content);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'compressed-pdfs.zip';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showNotification('All files downloaded successfully', 'success');
    });
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    const container = document.querySelector('.notification-container') || document.body;
    container.appendChild(notification);
    
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

function removeNotification(notification) {
    notification.classList.remove('show');
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 300);
}

function repositionNotifications() {
    const notifications = document.querySelectorAll('.notification');
    notifications.forEach((notification, index) => {
        notification.style.top = `${20 + index * 80}px`;
    });
}

function setDownloadAllToCompress() {
    downloadAllBtn.textContent = 'Compress Files';
    downloadAllBtn.className = 'download-all-btn compress';
}

function setDownloadAllToDownload() {
    downloadAllBtn.textContent = 'Download All Files';
    downloadAllBtn.className = 'download-all-btn download';
}

function updateCompressionStatus() {
    // Update file items to show compression status
    const fileItems = document.querySelectorAll('.file-item');
    fileItems.forEach((item, index) => {
        const file = files[index];
        if (file) {
            const isCompressed = compressedFiles.some(cf => 
                cf.original.name.toLowerCase() === file.name.toLowerCase() && 
                cf.original.size === file.size
            );
            
            // Update or add compression status
            let statusElement = item.querySelector('.compression-status');
            if (isCompressed && !statusElement) {
                statusElement = document.createElement('div');
                statusElement.className = 'compression-status';
                statusElement.innerHTML = '<span class="status-badge compressed">✓ Compressed</span>';
                const infoElement = item.querySelector('.file-info');
                if (infoElement) {
                    infoElement.appendChild(statusElement);
                }
            } else if (!isCompressed && statusElement) {
                statusElement.remove();
            }
        }
    });
}
