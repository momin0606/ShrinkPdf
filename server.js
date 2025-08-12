const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs-extra');
const path = require('path');
const { exec } = require('child_process');
const { promisify } = require('util');
const { v4: uuidv4 } = require('uuid');

const execAsync = promisify(exec);
const app = express();
const PORT = process.env.PORT || 3003;

// Middleware
app.use(cors());
app.use(express.json());

// Serve static files (HTML, CSS, JS)
app.use(express.static(__dirname));

// Create directories
const uploadsDir = path.join(__dirname, 'uploads');
const compressedDir = path.join(__dirname, 'compressed');

fs.ensureDirSync(uploadsDir);
fs.ensureDirSync(compressedDir);

// Configure multer
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => cb(null, `${uuidv4()}-${file.originalname}`)
});

const upload = multer({
  storage,
  limits: { fileSize: 100 * 1024 * 1024 }, // 100MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') cb(null, true);
    else cb(new Error('Only PDF files allowed'), false);
  }
});

// Routes
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/compress', upload.single('pdf'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, error: 'No PDF file uploaded' });
    }

    const { compressionLevel = 60 } = req.body;
    const inputPath = req.file.path;
    const originalSize = req.file.size;

    const outputFilename = `compressed-${req.file.originalname}`;
    const outputPath = path.join(compressedDir, outputFilename);

    console.log(`🚀 Starting compression: ${req.file.originalname}`);
    console.log(`📊 Compression level: ${compressionLevel}`);
    console.log(`📏 Original size: ${(originalSize / (1024 * 1024)).toFixed(2)} MB`);
    const startTime = Date.now();

    const isSmallFile = originalSize < 5 * 1024 * 1024;
    if (isSmallFile) {
      console.log(`🔍 Small file detected (${(originalSize / (1024 * 1024)).toFixed(2)} MB) - will use conservative compression`);
    }

    const getGsSettings = (level) => {
      if (isSmallFile) {
        return '-dPDFSETTINGS=/printer -dColorImageResolution=200 -dGrayImageResolution=200 -dMonoImageResolution=200 -dJPEGQuality=85';
      } else if (level <= 20) {
        return '-dPDFSETTINGS=/screen -dColorImageResolution=72 -dGrayImageResolution=72 -dMonoImageResolution=72 -dJPEGQuality=20';
      } else if (level <= 40) {
        return '-dPDFSETTINGS=/ebook -dColorImageResolution=100 -dGrayImageResolution=100 -dMonoImageResolution=100 -dJPEGQuality=35';
      } else if (level <= 60) {
        return '-dPDFSETTINGS=/ebook -dColorImageResolution=120 -dGrayImageResolution=120 -dMonoImageResolution=120 -dJPEGQuality=50';
      } else if (level <= 80) {
        return '-dPDFSETTINGS=/printer -dColorImageResolution=150 -dGrayImageResolution=150 -dMonoImageResolution=150 -dJPEGQuality=70';
      } else {
        return '-dPDFSETTINGS=/prepress -dColorImageResolution=200 -dGrayImageResolution=200 -dMonoImageResolution=200 -dJPEGQuality=85';
      }
    };

    const compressionStrategies = [
      async () => {
        const gsCommand = process.platform === 'win32' 
          ? `"C:\\Program Files\\gs\\gs10.05.1\\bin\\gswin64c.exe" -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 ${getGsSettings(compressionLevel)} -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`
          : `gs -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 ${getGsSettings(compressionLevel)} -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`;
        console.log(`Executing Strategy 1: ${gsCommand}`);
        await execAsync(gsCommand, { timeout: 300000, maxBuffer: 1024 * 1024 * 100 });
        return true;
      },
      async () => {
        const gsCommand = process.platform === 'win32'
          ? `"C:\\Program Files\\gs\\gs10.05.1\\bin\\gswin64c.exe" -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/screen -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`
          : `gs -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/screen -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`;
        console.log(`Executing Strategy 2: ${gsCommand}`);
        await execAsync(gsCommand, { timeout: 300000, maxBuffer: 1024 * 1024 * 100 });
        return true;
      },
      async () => {
        const gsCommand = process.platform === 'win32'
          ? `"C:\\Program Files\\gs\\gs10.05.1\\bin\\gswin64c.exe" -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/printer -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`
          : `gs -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/printer -dOptimize=true -sOutputFile="${outputPath}" "${inputPath}"`;
        console.log(`Executing Strategy 3: ${gsCommand}`);
        await execAsync(gsCommand, { timeout: 300000, maxBuffer: 1024 * 1024 * 100 });
        return true;
      },
      async () => {
        const gsCommand = process.platform === 'win32'
          ? `"C:\\Program Files\\gs\\gs10.05.1\\bin\\gswin64c.exe" -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/default -dOptimize=false -sOutputFile="${outputPath}" "${inputPath}"`
          : `gs -dNOPAUSE -dBATCH -dSAFER -sDEVICE=pdfwrite -dCompatibilityLevel=1.4 -dPDFSETTINGS=/default -dOptimize=false -sOutputFile="${outputPath}" "${inputPath}"`;
        console.log(`Executing Strategy 4: ${gsCommand}`);
        await execAsync(gsCommand, { timeout: 300000, maxBuffer: 1024 * 1024 * 100 });
        return true;
      }
    ];

    let compressionSuccess = false;

    for (let i = 0; i < compressionStrategies.length; i++) {
      try {
        await compressionStrategies[i]();
        if (await fs.pathExists(outputPath)) {
          const compressedSize = (await fs.stat(outputPath)).size;
          if (compressedSize < originalSize) {
            compressionSuccess = true;
            break;
          } else {
            await fs.remove(outputPath);
          }
        }
      } catch {
        if (await fs.pathExists(outputPath)) await fs.remove(outputPath);
      }
    }

    if (!compressionSuccess) {
      return res.json({
        success: false,
        error: 'All compression methods failed.',
        originalFile: { name: req.file.originalname, size: originalSize },
        compression: { level: compressionLevel, ratio: 0, saved: 0, duration: 0 }
      });
    }

    const compressedSize = (await fs.stat(outputPath)).size;
    const compressionRatio = ((originalSize - compressedSize) / originalSize * 100).toFixed(2);
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    return res.json({
      success: true,
      originalFile: { name: req.file.originalname, size: originalSize },
      compressedFile: { name: outputFilename, size: compressedSize, downloadUrl: `/api/download/${outputFilename}` },
      compression: { level: compressionLevel, ratio: compressionRatio, saved: originalSize - compressedSize, duration }
    });

  } catch (error) {
    res.status(500).json({ error: 'Compression failed', details: error.message });
  }
});

app.get('/api/download/:filename', async (req, res) => {
  try {
    const filePath = path.join(compressedDir, req.params.filename);
    if (!await fs.pathExists(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }
    res.download(filePath, req.params.filename.replace(/^compressed-/, ''));
  } catch {
    res.status(500).json({ error: 'Download failed' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 PDF Compression Server running on port ${PORT}`);
});
