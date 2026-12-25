import React, { useState, useEffect, useRef } from 'react';
import { Product, ProductCondition } from '../types';

interface ProductDetailProps {
  logo?: string | null;
  whatsappTemplate?: string;
  product: Product;
  onClose: () => void;
  onAddToCart: (product: Product, size: number | string) => void;
  onProductViewed: (product: Product) => boolean;
}

const CONDITION_LABELS: Record<ProductCondition, string> = {
  nuevo: 'Nuevo (DS) en Caja Original',
  nuevo_sin_caja: 'Nuevo sin Caja',
  como_nuevo: 'Como Nuevo (VNDS)',
  usados_baratos: 'Usado (Excelente Estado)'
};

export const ProductDetail: React.FC<ProductDetailProps> = ({
  logo,
  whatsappTemplate,
  product,
  onClose,
  onAddToCart,
  onProductViewed
}) => {
  const getFrontImage = () => {
    if (product.images) {
      if (Array.isArray(product.images)) {
        const first = product.images.find(url => typeof url === 'string' && url.trim() !== '');
        if (first) return first;
      } else if (typeof product.images === 'object') {
        if (product.images.front) return product.images.front;
      }
    }
    return product.image;
  };

  const [activeImage, setActiveImage] = useState<string>(() => getFrontImage());
  const [selectedSize, setSelectedSize] = useState<number | string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isAdded, setIsAdded] = useState(false);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [viewerBounds, setViewerBounds] = useState({ width: 0, height: 0 });
  const lastTrackedProductRef = useRef<string | null>(null);

  useEffect(() => {
    if (lastTrackedProductRef.current === product.id) return;
    if (onProductViewed(product) !== false) lastTrackedProductRef.current = product.id;
  }, [onProductViewed, product.id]);

  useEffect(() => {
    setActiveImage(getFrontImage());
    if (product.availableSizes && product.availableSizes.length === 1) {
      const singleSize = product.availableSizes[0];
      const isSoldOut = product.isSoldOut || (product.soldOutSizes && product.soldOutSizes.map(String).includes(String(singleSize)));
      if (!isSoldOut) {
        setSelectedSize(singleSize);
      }
    } else {
      setSelectedSize(null);
    }
  }, [product]);

  const SELLER_PHONE = "18299745066"; 

  let galleryImages: { label: string; url: string }[] = [];
  if (product.images) {
    if (Array.isArray(product.images)) {
      galleryImages = product.images
        .filter((url): url is string => typeof url === 'string' && url.trim() !== '')
        .map((url, idx) => ({
          label: `Ángulo ${idx + 1}`,
          url: url
        }));
    } else if (typeof product.images === 'object') {
      const slots = [
        { label: 'Frente', url: product.images.front },
        { label: 'Detrás', url: product.images.back },
        { label: 'Izquierda', url: product.images.left },
        { label: 'Derecha', url: product.images.right },
        { label: 'Arriba', url: product.images.top },
        { label: 'Abajo', url: product.images.bottom },
      ];
      galleryImages = slots.filter(img => typeof img.url === 'string' && img.url.trim() !== '') as { label: string; url: string }[];
    } else if (typeof product.images === 'string' && (product.images as string).trim() !== '') {
      galleryImages = [{ label: 'Frente', url: product.images }];
    }
  }

  if (galleryImages.length === 0 && product.image) {
    galleryImages = [{ label: 'Frente', url: product.image }];
  }

  const handleAddToCartAction = () => {
    if (!selectedSize) {
      alert("⚠️ Por favor, selecciona una talla antes de añadir a la bolsa.");
      return;
    }
    
    setIsAdding(true);
    setTimeout(() => {
      onAddToCart(product, selectedSize);
      setIsAdding(false);
      setIsAdded(true);
      
      setTimeout(() => {
        setIsAdded(false);
      }, 2000);
    }, 400);
  };

  const handleWhatsAppAction = () => {
    if (!selectedSize) {
      alert("⚠️ Por favor, selecciona una talla para confirmar disponibilidad por WhatsApp.");
      return;
    }

    const detailsStr = `ESTOY INTERESADO EN:\n` +
      `• ${product.name}\n` +
      `• Marca: ${product.brand}\n` +
      `• Talla: ${selectedSize}\n` +
      `• Precio: RD$${Number(product.price).toLocaleString()}\n` +
      `• Referencia: ${product.image}`;

    const defaultTemplate = "¡Hola! Quiero confirmar el siguiente pedido:\n\n[DETALLES]\n\n• TOTAL FINAL: [TOTAL]\n\n¿Tienen disponibilidad para entrega hoy?";
    const template = whatsappTemplate || defaultTemplate;

    const finalMessage = template
      .replace("[DETALLES]", detailsStr)
      .replace("[TOTAL]", `RD$${Number(product.price).toLocaleString()}`);

    const waUrl = `https://wa.me/${SELLER_PHONE}?text=${encodeURIComponent(finalMessage)}`;
    window.open(waUrl, '_blank');
  };

  // Zoom & Pan Interactive State
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomScale, setZoomScale] = useState(1);
  const displayedImageScale = zoomScale * 1.1;
  const [panPosition, setPanPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const viewerBoundsRef = React.useRef<HTMLDivElement>(null);
  const lastTapRef = React.useRef<number>(0);
  const initialTouchDistanceRef = React.useRef<number | null>(null);
  const initialScaleRef = React.useRef<number>(1);
  const isPinchingRef = React.useRef<boolean>(false);
  const touchStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const gestureModeRef = React.useRef<'swipe' | 'pan' | 'pinch' | 'none'>('none');

  const imageAspectRatio = imageDimensions ? imageDimensions.width / imageDimensions.height : 1;
  const panImageBounds = imageDimensions && viewerBounds.width > 0 && viewerBounds.height > 0
    ? {
        width: Math.min(viewerBounds.width, viewerBounds.height * imageAspectRatio),
        height: Math.min(viewerBounds.height, viewerBounds.width / imageAspectRatio)
      }
    : viewerBounds;

  useEffect(() => {
    const boundsElement = viewerBoundsRef.current;
    if (!boundsElement) return;

    const resizeObserver = new ResizeObserver(([entry]) => {
      setViewerBounds({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    resizeObserver.observe(boundsElement);
    return () => resizeObserver.disconnect();
  }, []);

  // Reset zoom whenever product or activeImage changes
  useEffect(() => {
    setIsZoomed(false);
    setZoomScale(1);
    setPanPosition({ x: 0, y: 0 });
    setImageDimensions(null);
    gestureModeRef.current = 'none';
    touchStartRef.current = null;
  }, [activeImage, product]);

  const toggleZoom = (targetX = 0, targetY = 0) => {
    if (isZoomed || zoomScale > 1.05) {
      setIsZoomed(false);
      setZoomScale(1);
      setPanPosition({ x: 0, y: 0 });
    } else {
      setIsZoomed(true);
      setZoomScale(2.8);
      const maxPanX = panImageBounds.width > 0 ? panImageBounds.width * (2.8 * 1.1 - 1) / 2 : 120;
      const maxPanY = panImageBounds.height > 0 ? panImageBounds.height * (2.8 * 1.1 - 1) / 2 : 120;
      const boundedX = Math.min(Math.max(-targetX * 0.3, -maxPanX), maxPanX);
      const boundedY = Math.min(Math.max(-targetY * 0.3, -maxPanY), maxPanY);
      setPanPosition({ x: boundedX, y: boundedY });
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.target instanceof Element && e.target.closest('button')) {
      gestureModeRef.current = 'none';
      return;
    }

    if (e.touches.length === 2) {
      gestureModeRef.current = 'pinch';
      isPinchingRef.current = true;
      setIsDragging(false);
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      initialTouchDistanceRef.current = dist;
      initialScaleRef.current = zoomScale;
    } else if (e.touches.length === 1) {
      isPinchingRef.current = false;
      const touch = e.touches[0];
      const now = Date.now();
      const timeSinceLastTap = now - lastTapRef.current;

      if (timeSinceLastTap < 300 && timeSinceLastTap > 0) {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const offsetX = touch.clientX - (rect.left + rect.width / 2);
        const offsetY = touch.clientY - (rect.top + rect.height / 2);
        toggleZoom(offsetX, offsetY);
        lastTapRef.current = 0;
        touchStartRef.current = null;
        gestureModeRef.current = 'none';
        return;
      }
      lastTapRef.current = now;

      touchStartRef.current = { x: touch.clientX, y: touch.clientY };
      if (isZoomed || zoomScale > 1.05) {
        gestureModeRef.current = 'pan';
        setIsDragging(true);
        setDragStart({
          x: touch.clientX - panPosition.x,
          y: touch.clientY - panPosition.y
        });
      } else {
        gestureModeRef.current = 'swipe';
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && initialTouchDistanceRef.current) {
      gestureModeRef.current = 'pinch';
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / initialTouchDistanceRef.current;
      const newScale = Math.min(Math.max(initialScaleRef.current * ratio, 1), 3.5);
      setZoomScale(newScale);
      setIsZoomed(newScale > 1.05);
      if (newScale <= 1.05) setPanPosition({ x: 0, y: 0 });
    } else if (e.touches.length === 1 && gestureModeRef.current === 'pan' && isDragging && (isZoomed || zoomScale > 1.05)) {
      const touch = e.touches[0];
      const maxPanX = panImageBounds.width > 0 ? panImageBounds.width * (displayedImageScale - 1) / 2 : 180;
      const maxPanY = panImageBounds.height > 0 ? panImageBounds.height * (displayedImageScale - 1) / 2 : 180;
      const newX = Math.min(Math.max(touch.clientX - dragStart.x, -maxPanX), maxPanX);
      const newY = Math.min(Math.max(touch.clientY - dragStart.y, -maxPanY), maxPanY);
      setPanPosition({ x: newX, y: newY });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      initialTouchDistanceRef.current = null;
      isPinchingRef.current = false;
    }
    if (e.touches.length === 0) {
      setIsDragging(false);
      const touch = e.changedTouches[0];
      if (gestureModeRef.current === 'swipe' && touchStartRef.current && touch) {
        const deltaX = touch.clientX - touchStartRef.current.x;
        const deltaY = touch.clientY - touchStartRef.current.y;
        const swipeThreshold = Math.max(56, viewerBounds.width * 0.16);
        if (Math.hypot(deltaX, deltaY) > 12) lastTapRef.current = 0;
        if (Math.abs(deltaX) >= swipeThreshold && Math.abs(deltaX) > Math.abs(deltaY) * 1.25) {
          const activeIndex = galleryImages.findIndex(image => image.url === activeImage);
          if (activeIndex >= 0 && galleryImages.length > 1) {
            const direction = deltaX < 0 ? 1 : -1;
            const nextIndex = (activeIndex + direction + galleryImages.length) % galleryImages.length;
            setActiveImage(galleryImages[nextIndex].url);
          }
        }
      }
      if (zoomScale <= 1.05) {
        setIsZoomed(false);
        setZoomScale(1);
        setPanPosition({ x: 0, y: 0 });
      }
      touchStartRef.current = null;
      gestureModeRef.current = 'none';
    }
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isZoomed || zoomScale > 1.05) {
      setIsDragging(true);
      setDragStart({
        x: e.clientX - panPosition.x,
        y: e.clientY - panPosition.y
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isDragging && (isZoomed || zoomScale > 1.05)) {
      const maxPanX = panImageBounds.width > 0 ? panImageBounds.width * (displayedImageScale - 1) / 2 : 180;
      const maxPanY = panImageBounds.height > 0 ? panImageBounds.height * (displayedImageScale - 1) / 2 : 180;
      const newX = Math.min(Math.max(e.clientX - dragStart.x, -maxPanX), maxPanX);
      const newY = Math.min(Math.max(e.clientY - dragStart.y, -maxPanY), maxPanY);
      setPanPosition({ x: newX, y: newY });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const isSportwear = product.category?.toLowerCase().includes('bermuda') || 
                      product.category?.toLowerCase().includes('licra') || 
                      product.category?.toLowerCase().includes('sportwear') || 
                      product.category?.toLowerCase().includes('ropa');

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-2 sm:p-4 md:p-8 animate-fade-in">
      {/* Dark backdrop */}
      <div 
        className="absolute inset-0 bg-black/85 backdrop-blur-md transition-opacity" 
        onClick={onClose}
      />
      
      {/* Dark Luxury Modal Container */}
      <div className="relative w-full max-w-5xl bg-[#0C0C0E] rounded-2xl md:rounded-3xl border border-white/10 flex flex-col md:flex-row overflow-hidden shadow-[0_0_80px_rgba(239,68,68,0.2)] max-h-[92vh] z-10">
        
        {/* Close Button */}
        <button 
          onClick={onClose} 
          aria-label="Cerrar modal"
          className="absolute top-4 right-4 z-20 p-2.5 bg-zinc-900/80 hover:bg-red-600 text-zinc-400 hover:text-white rounded-full transition-all active:scale-95 border border-white/10 backdrop-blur-md shadow-lg"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* Left Column: Image Gallery & Interactive Zoom Viewer */}
        <div className="w-full md:w-1/2 bg-black flex flex-col shrink-0 border-b md:border-b-0 md:border-r border-white/10 p-1 sm:p-2 md:p-3 justify-between relative select-none">
          {/* Main Image Container - bounded by the available viewport space */}
          <div ref={viewerBoundsRef} className="w-full h-[42vh] sm:h-[380px] md:h-[420px] flex items-center justify-center relative overflow-hidden rounded-2xl bg-[#09090b]">
            <div
              className={`flex items-center justify-center relative overflow-hidden rounded-2xl bg-[#09090b] touch-none ${
                isZoomed ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
              }`}
              style={{ width: '100%', height: '100%' }}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onDoubleClick={(e) => {
                if (e.target instanceof Element && e.target.closest('button')) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const offsetX = e.clientX - (rect.left + rect.width / 2);
                const offsetY = e.clientY - (rect.top + rect.height / 2);
                toggleZoom(offsetX, offsetY);
              }}
            >
              {/* Interactive Zoom Control / Badge */}
              <div className="absolute top-3 left-3 z-10 flex items-center space-x-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleZoom();
                  }}
                  className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider backdrop-blur-md transition-all flex items-center space-x-1.5 shadow-lg border active:scale-95 ${
                    isZoomed
                      ? 'bg-red-600 text-white border-red-500 shadow-red-950/50 scale-105'
                      : 'bg-zinc-900/90 text-zinc-300 border-white/10 hover:border-white/30 hover:text-white'
                  }`}
                  title="Toca para alternar zoom táctil"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {isZoomed ? (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
                    ) : (
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" />
                    )}
                  </svg>
                  <span>{isZoomed ? `Zoom ${zoomScale.toFixed(1)}x` : 'Zoom 1x'}</span>
                </button>

                {!isZoomed && (
                  <span className="hidden sm:inline-block text-[9px] text-zinc-500 uppercase tracking-widest font-bold bg-black/50 px-2 py-1 rounded-md border border-white/5 backdrop-blur-sm">
                    Doble toque para zoom
                  </span>
                )}
              </div>

              {/* Main Product Image fills the available viewer area */}
              <img
                src={activeImage}
                crossOrigin="anonymous"
                loading="eager"
                draggable={false}
                onLoad={(e) => setImageDimensions({ width: e.currentTarget.naturalWidth, height: e.currentTarget.naturalHeight })}
                className={`block max-h-full max-w-full w-full h-full object-contain p-0 drop-shadow-2xl origin-center will-change-transform ${
                  isDragging || isPinchingRef.current ? 'transition-none' : 'transition-transform duration-300 ease-out'
                }`}
                style={{
                  transform: `translate3d(${panPosition.x}px, ${panPosition.y}px, 0) scale(${displayedImageScale})`
                }}
                alt={product.name}
              />
            </div>
          </div>

          {/* Gallery thumbnails */}
          {galleryImages.length > 1 && (
            <div className="flex items-center justify-center space-x-2 pt-3 overflow-x-auto no-scrollbar">
              {galleryImages.map((img, i) => (
                <button 
                  key={i} 
                  onClick={() => setActiveImage(img.url)} 
                  className={`w-14 h-14 rounded-xl overflow-hidden border-2 transition-all p-0 bg-zinc-900 shrink-0 ${
                    activeImage === img.url 
                      ? 'border-red-600 shadow-lg shadow-red-900/40 scale-105' 
                      : 'border-white/10 hover:border-white/30 opacity-60 hover:opacity-100'
                  }`}
                >
                  <img 
                    src={img.url} 
                    crossOrigin="anonymous" 
                    className="block w-full h-full object-contain p-0 scale-110"
                    alt="" 
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Column: Product Details & Actions */}
        <div className="w-full md:w-1/2 overflow-y-auto p-6 sm:p-8 md:p-10 space-y-6">
          
          {/* Header Info */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2">
              <span className="px-3 py-1 bg-red-600 text-white text-[10px] font-black uppercase rounded italic tracking-widest shadow-md">
                {product.brand}
              </span>
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-zinc-900 text-zinc-400 text-[10px] font-black uppercase rounded italic tracking-widest border border-white/5">
                <svg className="w-3 h-3 text-red-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Auténtico 100%</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-[1000] italic uppercase tracking-tighter text-white leading-none">
              {product.name}
            </h1>

            <div className="pt-2">
              <span className="text-[10px] text-zinc-500 font-black uppercase tracking-widest block">Lowest Ask</span>
              <div className="text-3xl sm:text-4xl font-black italic text-red-600 tracking-tight">
                RD${Number(product.price).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Condition Info */}
          <div className="p-3.5 bg-zinc-900/70 rounded-xl border border-white/5 flex items-center justify-between text-xs">
            <span className="font-bold uppercase tracking-wider text-zinc-500 text-[10px]">Condición:</span>
            <span className="font-black italic uppercase text-white">
              {product.condition ? CONDITION_LABELS[product.condition] : 'Nuevo en Caja Original'}
            </span>
          </div>

          {/* Size Matrix */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-widest text-zinc-400">
                Seleccionar Talla ({isSportwear ? 'Ropa' : 'US'})
              </span>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
              {product.availableSizes.map(size => {
                const isSizeSoldOut = product.isSoldOut || (product.soldOutSizes && product.soldOutSizes.map(String).includes(String(size))) || (product.stock ?? 1) === 0;
                const isSelected = selectedSize === size;

                return (
                  <button 
                    key={size}
                    disabled={isSizeSoldOut}
                    onClick={() => { setSelectedSize(size); setIsAdded(false); }}
                    className={`py-3 px-2 rounded-xl text-xs sm:text-sm font-black italic border transition-all flex flex-col items-center justify-center ${
                      isSizeSoldOut 
                        ? 'opacity-20 bg-zinc-900 border-white/5 cursor-not-allowed line-through text-zinc-600' 
                        : isSelected 
                          ? 'bg-red-600 border-red-600 text-white shadow-lg shadow-red-900/40 scale-105' 
                          : 'bg-zinc-900/80 border-white/10 text-white hover:border-red-600 hover:text-red-500'
                    }`}
                  >
                    <span>{size}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions: Add to Bag & WhatsApp Order */}
          <div className="space-y-3 pt-2">
            <button 
              onClick={handleAddToCartAction}
              disabled={isAdding || isAdded}
              className={`w-full py-4 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center space-x-2 shadow-xl ${
                isAdded 
                  ? 'bg-emerald-600 text-white shadow-emerald-900/30' 
                  : isAdding 
                    ? 'bg-zinc-800 text-white cursor-wait' 
                    : 'bg-red-600 hover:bg-red-500 text-white shadow-red-900/40 active:scale-[0.98]'
              }`}
            >
              {isAdded ? (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>¡Añadido a la Bolsa!</span>
                </>
              ) : isAdding ? (
                <span>Añadiendo...</span>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                  </svg>
                  <span>Añadir a la Bolsa</span>
                </>
              )}
            </button>

            <button 
              onClick={handleWhatsAppAction} 
              className="w-full bg-[#25D366] hover:bg-[#20ba59] text-white py-3.5 rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center space-x-2 shadow-lg shadow-green-900/30 active:scale-[0.98]"
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/>
              </svg>
              <span>Consultar por WhatsApp</span>
            </button>
          </div>

          {/* Description */}
          {product.description && (
            <div className="pt-3 border-t border-white/10">
              <h4 className="text-[10px] font-black uppercase tracking-[0.3em] text-zinc-500 mb-1.5">
                Reseña Técnica
              </h4>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed italic">
                "{product.description}"
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
