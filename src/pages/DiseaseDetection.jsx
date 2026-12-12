import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Upload, AlertCircle, Activity, Camera, Image as ImageIcon, X, ShieldAlert } from 'lucide-react';
import { mlAPI, reportsAPI } from '@/services/api';
import { useLanguage } from '@/context/LanguageContext';
import { useSystem } from '@/context/SystemContext';

const MIN_IMAGES = 3;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function DiseaseDetection() {
  const { lang, t } = useLanguage();
  const { isModelEnabled } = useSystem();
  const isEnabled = isModelEnabled('disease_det');
  const [selectedImages, setSelectedImages] = useState([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('upload');
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const previewUrlsRef = useRef(new Set());

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
      setCameraActive(true);
      setError('');
    } catch {
      setError('Camera not available. Please allow camera permission or use file upload.');
    }
  };

  const clearImages = () => {
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    setSelectedImages([]);
    setResult(null);
    setError('');
  };

  const addImages = useCallback((files) => {
    const newFiles = Array.from(files);
    if (newFiles.some((file) => !ALLOWED_IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_SIZE)) {
      setError('Use JPEG, PNG, or WebP images no larger than 10 MB each.');
      return;
    }

    const additions = newFiles.map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return { file, previewUrl };
    });
    setSelectedImages((current) => [...current, ...additions]);
    setResult(null);
    setError('');
  }, []);

  const handleFileChange = (event) => {
    addImages(event.target.files || []);
    event.target.value = '';
  };

  const removeImage = (previewUrl) => {
    URL.revokeObjectURL(previewUrl);
    previewUrlsRef.current.delete(previewUrl);
    setSelectedImages((current) => current.filter((image) => image.previewUrl !== previewUrl));
    setResult(null);
    setError('');
  };

  const capturePhoto = useCallback(() => {
    if (!videoRef.current?.videoWidth) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      setError('Unable to capture an image from the camera.');
      return;
    }
    context.drawImage(videoRef.current, 0, 0);
    canvas.toBlob((blob) => {
      if (!blob) {
        setError('Unable to capture an image from the camera.');
        return;
      }
      addImages([new File([blob], `plant-photo-${Date.now()}.jpg`, { type: 'image/jpeg' })]);
    }, 'image/jpeg', 0.92);
  }, [addImages]);

  const handleAnalyze = async () => {
    if (!isEnabled) {
      setError('The disease detection model is currently disabled by the administrator.');
      return;
    }
    if (selectedImages.length < MIN_IMAGES) {
      setError(`Please provide at least ${MIN_IMAGES} photos of the plant.`);
      return;
    }

    setIsAnalyzing(true);
    setError('');
    try {
      const files = selectedImages.map(({ file }) => file);
      const response = await mlAPI.detectDisease(files, lang);
      setResult(response.data);
      const firstImage = files[0];
      const imageData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(firstImage);
      });
      reportsAPI.generate({
        title: 'Plant Disease Report',
        reportType: 'Disease',
        predictionId: 'disease-latest',
        inputData: { fileNames: files.map((file) => file.name) },
        outputData: response.data,
        imageData,
        imageName: firstImage.name,
      }).catch(() => {});
    } catch (requestError) {
      setResult(null);
      setError(requestError.response?.data?.detail || 'The trained disease model could not return a result.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const photoCountLabel = lang === 'Hindi'
    ? `${selectedImages.length} / कम से कम ${MIN_IMAGES} तस्वीरें`
    : `${selectedImages.length} / ${MIN_IMAGES} photos minimum`;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto space-y-8"
    >
      <div className="text-left mb-8">
        <h1 className="text-4xl font-bold text-surface-900 dark:text-white whitespace-pre-line">
          {t('seeTheProblem')}
        </h1>
        <p className="text-lg text-surface-600 dark:text-surface-300 mt-4 max-w-2xl">
          The trained ML model predicts plant disease from at least three photos. AI is used only for prevention timing and precautions.
        </p>

        {!isEnabled && (
          <div className="mt-4 p-4 bg-amber-50 dark:bg-amber-900/30 border border-amber-300 dark:border-amber-700 rounded-2xl flex items-center gap-2.5 text-amber-800 dark:text-amber-200 text-sm font-semibold shadow-sm">
            <ShieldAlert size={18} className="text-amber-600 dark:text-amber-400 shrink-0" />
            <span>Model temporarily offline: disease detection is under administrator maintenance.</span>
          </div>
        )}
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        <div className="card p-6">
          <h2 className="text-xl font-semibold text-surface-900 dark:text-white mb-2">{t('uploadLeafImage')}</h2>
          <p className="text-sm text-surface-500 dark:text-surface-400 mb-4">{photoCountLabel}</p>

          <div className="flex rounded-xl overflow-hidden border border-surface-200 dark:border-dark-border mb-5">
            <button
              type="button"
              onClick={() => { setMode('upload'); stopCamera(); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${mode === 'upload' ? 'bg-primary-600 text-white' : 'bg-white dark:bg-dark-surface text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-dark-bg'}`}
            >
              <ImageIcon size={16} />
              {lang === 'Hindi' ? 'गैलरी से चुनें' : 'Choose Images'}
            </button>
            <button
              type="button"
              onClick={() => { stopCamera(); setMode('camera'); clearImages(); startCamera(); }}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm font-medium transition-colors ${mode === 'camera' ? 'bg-primary-600 text-white' : 'bg-white dark:bg-dark-surface text-surface-600 dark:text-surface-300 hover:bg-surface-50 dark:hover:bg-dark-bg'}`}
            >
              <Camera size={16} />
              {lang === 'Hindi' ? 'कैमरा से लें' : 'Take Photos'}
            </button>
          </div>

          {mode === 'upload' && (
            <div
              className="border-2 border-dashed border-surface-300 dark:border-dark-border rounded-xl p-8 flex flex-col items-center justify-center bg-surface-50 dark:bg-dark-surface cursor-pointer hover:border-primary-500 transition-colors"
              onClick={() => document.getElementById('file-upload').click()}
            >
              <Upload className="w-12 h-12 text-surface-400 dark:text-surface-500 mb-4" />
              <p className="text-surface-700 dark:text-surface-200 font-medium mb-1">{t('clickToUpload')}</p>
              <p className="text-sm text-surface-500 dark:text-surface-400 text-center">Select 3 or more JPEG, PNG, or WebP photos (max 10 MB each)</p>
              <input id="file-upload" type="file" className="hidden" accept="image/jpeg,image/png,image/webp" multiple onChange={handleFileChange} />
            </div>
          )}

          {mode === 'camera' && (
            <div className="space-y-3">
              <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
                    <Camera size={40} className="mb-2 opacity-50" />
                    <p className="text-sm opacity-70">{lang === 'Hindi' ? 'कैमरा शुरू हो रहा है...' : 'Starting camera...'}</p>
                  </div>
                )}
              </div>
              {cameraActive && (
                <button type="button" onClick={capturePhoto} className="btn-primary w-full flex items-center justify-center gap-2">
                  <Camera size={18} />
                  {lang === 'Hindi' ? 'फोटो खींचें' : 'Capture Photo'}
                </button>
              )}
            </div>
          )}

          {selectedImages.length > 0 && (
            <div className="mt-4">
              <div className="grid grid-cols-3 gap-3">
                {selectedImages.map(({ file, previewUrl }) => (
                  <div key={previewUrl} className="relative">
                    <img src={previewUrl} alt={file.name} className="w-full h-24 object-cover rounded-lg border border-surface-200 dark:border-dark-border" />
                    <button
                      type="button"
                      onClick={() => removeImage(previewUrl)}
                      className="absolute top-1 right-1 p-1 bg-black/60 hover:bg-black/80 text-white rounded-full"
                      title="Remove photo"
                    >
                      <X size={14} />
                    </button>
                    <p className="text-xs text-surface-500 truncate mt-1">{file.name}</p>
                  </div>
                ))}
              </div>
              <button type="button" onClick={clearImages} className="mt-3 text-sm text-surface-600 dark:text-surface-300 underline">
                {lang === 'Hindi' ? 'सभी तस्वीरें हटाएं' : 'Clear all photos'}
              </button>
            </div>
          )}

          <button
            type="button"
            className={`btn-primary w-full mt-5 ${(selectedImages.length < MIN_IMAGES || isAnalyzing || !isEnabled) ? 'opacity-50 cursor-not-allowed' : ''}`}
            disabled={selectedImages.length < MIN_IMAGES || isAnalyzing || !isEnabled}
            onClick={handleAnalyze}
          >
            {!isEnabled ? 'Model Offline (Disabled by Admin)' : isAnalyzing ? t('analyzingImage') : selectedImages.length < MIN_IMAGES ? `Add ${MIN_IMAGES - selectedImages.length} more photo${MIN_IMAGES - selectedImages.length === 1 ? '' : 's'}` : t('analyzeImage')}
          </button>
        </div>

        <div className="card p-6 flex flex-col">
          <h2 className="text-xl font-semibold text-surface-900 dark:text-white mb-4">ML Disease Prediction</h2>

          <div className="flex-1 flex flex-col justify-center">
            {isAnalyzing ? (
              <div className="flex flex-col items-center justify-center space-y-4 py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-100 border-t-primary-600"></div>
                <p className="text-surface-600 dark:text-surface-300 font-medium animate-pulse">{t('analyzingImage')}</p>
              </div>
            ) : result ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="text-2xl font-bold text-surface-900 dark:text-white">{result.disease}</h3>
                    <div className="flex items-center space-x-3 mt-2">
                      <span className="px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                        {result.confidence}% {t('confidence')}
                      </span>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${result.severity === 'High' ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400'}`}>
                        {result.severity} {t('severity')}
                      </span>
                    </div>
                  </div>
                  {selectedImages[0] && (
                    <img src={selectedImages[0].previewUrl} alt="Plant photo" className="w-20 h-20 object-cover rounded-lg border border-surface-200 dark:border-dark-border shadow-sm" />
                  )}
                </div>

                <div className="bg-surface-50 dark:bg-dark-surface p-4 rounded-xl border border-surface-200 dark:border-dark-border">
                  <h4 className="font-semibold text-surface-900 dark:text-white mb-3 flex items-center">
                    <Activity className="w-5 h-5 mr-2 text-primary-600" />
                    {lang === 'Hindi' ? 'रोकथाम का समय और सावधानियां' : 'Prevention timing and precautions'}
                  </h4>
                  <ol className="space-y-2 list-decimal list-inside text-surface-600 dark:text-surface-300">
                    {result.recommendations.map((recommendation, index) => (
                      <li key={index} className="pl-1">{recommendation}</li>
                    ))}
                  </ol>
                </div>
              </motion.div>
            ) : (
              <div className="flex flex-col items-center justify-center space-y-4 py-16 text-center">
                <div className="p-4 bg-surface-100 dark:bg-dark-surface rounded-full text-surface-400 dark:text-surface-500">
                  <AlertCircle className="w-12 h-12" />
                </div>
                <p className="text-surface-500 dark:text-surface-400">
                  {error || (selectedImages.length < MIN_IMAGES ? `Add at least ${MIN_IMAGES} plant photos to start.` : t('uploadPrompt'))}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="text-center text-sm text-surface-500 dark:text-surface-400">
        <p>The ML prediction and AI-generated prevention guidance are advisory. Consult an agricultural expert for serious or uncertain cases.</p>
      </div>
    </motion.div>
  );
}
