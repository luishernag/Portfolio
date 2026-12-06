document.addEventListener('DOMContentLoaded', function() {
    // Initialize all sliders
    const sliderContainers = document.querySelectorAll('.slider-container');
    
    sliderContainers.forEach(container => {
        const slider = container.querySelector('.slider');
        const slides = slider.querySelectorAll('.slide');
        const prevBtn = container.querySelector('.left-arrow');
        const nextBtn = container.querySelector('.right-arrow');
        
        // Clone first and last slides for infinite effect
        const firstSlide = slides[0].cloneNode(true);
        const lastSlide = slides[slides.length - 1].cloneNode(true);
        
        // Add clones to the slider
        slider.appendChild(firstSlide);
        slider.insertBefore(lastSlide, slides[0]);
        
        // Set initial position to show the first real slide
        slider.style.transform = 'translateX(-100%)';
        
        // Track current slide (1 because we have a clone before first slide)
        let currentSlide = 1;
        const totalSlides = slides.length;
        
        // Function to move to a specific slide
        function goToSlide(index, instant = false) {
            if (instant) {
                slider.style.transition = 'none';
            } else {
                // Increased duration to 0.8s for smoother, slower movement
                slider.style.transition = 'transform 0.8s ease-in-out';
            }
            slider.style.transform = `translateX(-${index * 100}%)`;
            currentSlide = index;
        }
        
        // Handle next slide (moves to the right)
        function next() {
            if (currentSlide >= totalSlides + 1) {
                // If we're at the end, instantly jump to the first real slide
                goToSlide(1, true);
                // Then animate to the next slide
                setTimeout(() => goToSlide(2), 10);
            } else {
                goToSlide(currentSlide + 1);
            }
        }
        
        // Handle previous slide (moves to the left)
        function prev() {
            if (currentSlide <= 0) {
                // If we're at the start, instantly jump to the last real slide
                goToSlide(totalSlides, true);
                // Then animate to the previous slide
                setTimeout(() => goToSlide(totalSlides - 1), 10);
            } else {
                goToSlide(currentSlide - 1);
            }
        }
        
        // Auto-slide functionality
        let slideInterval;
        const AUTO_SLIDE_INTERVAL = 2500; // 2.5 seconds
        
        // Function to start auto-sliding
        function startAutoSlide() {
            stopAutoSlide(); // Clear any existing interval
            slideInterval = setInterval(next, AUTO_SLIDE_INTERVAL);
        }
        
        // Function to stop auto-sliding
        function stopAutoSlide() {
            if (slideInterval) {
                clearInterval(slideInterval);
                slideInterval = null;
            }
        }
        
        // Handle transition end to handle the infinite loop
        slider.addEventListener('transitionend', function() {
            if (currentSlide === 0) {
                // If we've gone before the first slide, jump to the last real slide
                goToSlide(totalSlides, true);
            } else if (currentSlide === totalSlides + 1) {
                // If we've gone past the last slide, jump to the first real slide
                goToSlide(1, true);
            }
        });
        
        // Event listeners for buttons
        if (nextBtn) {
            nextBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                next();
                // Reset auto-slide timer on manual navigation
                stopAutoSlide();
                startAutoSlide();
            });
        }
        
        if (prevBtn) {
            prevBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                prev();
                // Reset auto-slide timer on manual navigation
                stopAutoSlide();
                startAutoSlide();
            });
        }
        
        // Pause auto-slide on hover
        container.addEventListener('mouseenter', stopAutoSlide);
        container.addEventListener('mouseleave', startAutoSlide);
        
        // Start auto-sliding
        startAutoSlide();
        
        // Touch events for mobile
        let touchStartX = 0;
        let touchEndX = 0;
        
        slider.addEventListener('touchstart', e => {
            touchStartX = e.touches[0].clientX;
        }, { passive: true });
        
        slider.addEventListener('touchend', e => {
            touchEndX = e.changedTouches[0].clientX;
            const swipeDiff = touchStartX - touchEndX;
            
            if (Math.abs(swipeDiff) > 50) { // Minimum swipe distance
                if (swipeDiff > 0) {
                    next(); // Swipe left
                } else {
                    prev(); // Swipe right
                }
            }
        }, { passive: true });
    });
    
    // Fade-in animation for projects as they come into view
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
            }
        });
    }, { 
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });
    
    document.querySelectorAll('.project').forEach(project => {
        observer.observe(project);
    });

    // ------------------------------------------------------------
    // Lightbox: toca / haz clic en una foto de una subpágina para verla
    // flotando sobre un fondo oscuro. Funciona con mouse y con dedos:
    //  - arrastrar: mover la foto cuando está ampliada
    //  - pellizcar (2 dedos) o rueda del mouse: zoom hacia el punto elegido
    //  - doble toque (celular) o un clic (mouse): zoom in/out en ese punto
    //  - tocar/clic fuera de la foto, o Esc: cerrar
    // Solo aplica a los .collage-item que NO son enlaces (<div>); los <a>
    // de la home siguen navegando a su página.
    // ------------------------------------------------------------
    const lightboxTargets = document.querySelectorAll('div.collage-item img');
    let suppressNextClick = false; // lo activa el arrastre de la tira horizontal (más abajo)

    if (lightboxTargets.length) {
        const overlay = document.createElement('div');
        overlay.className = 'lightbox-overlay';
        const lbImg = document.createElement('img');
        overlay.appendChild(lbImg);
        document.body.appendChild(overlay);

        const MIN_SCALE = 1;
        const MAX_SCALE = 5;
        const TAP_ZOOM = 2.5;   // zoom al hacer doble toque / clic
        const TAP_SLOP = 8;     // px: si el dedo se mueve más que esto, ya no es un toque

        let scale = 1, tx = 0, ty = 0;
        let ratio = 0;          // proporción ancho/alto de la foto abierta

        const pointers = new Map();
        let gesture = { moved: false, multi: false, onImage: false, startTime: 0, startX: 0, startY: 0 };
        let panStart = { x: 0, y: 0, tx: 0, ty: 0 };
        let pinchStart = null;
        let lastTap = { time: -1e9, x: 0, y: 0 };

        const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

        function applyTransform() {
            lbImg.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
            lbImg.classList.toggle('zoomed', scale > 1);
        }

        // Evita que la foto se arrastre fuera de la pantalla
        function clampPan() {
            const vw = overlay.clientWidth, vh = overlay.clientHeight;
            const maxX = Math.max(0, (lbImg.offsetWidth * scale - vw) / 2);
            const maxY = Math.max(0, (lbImg.offsetHeight * scale - vh) / 2);
            tx = clamp(tx, -maxX, maxX);
            ty = clamp(ty, -maxY, maxY);
        }

        // Ajusta la foto al 90% de la pantalla conservando su proporción
        function fitImage() {
            if (!ratio) { lbImg.style.width = ''; lbImg.style.height = ''; return; }
            const w = Math.min(overlay.clientWidth * 0.9, overlay.clientHeight * 0.9 * ratio);
            lbImg.style.width = w + 'px';
            lbImg.style.height = (w / ratio) + 'px';
        }

        function resetZoom() {
            scale = 1; tx = 0; ty = 0;
            applyTransform();
        }

        // Zoom manteniendo fijo el punto (fx, fy) de la pantalla
        function zoomAt(newScale, fx, fy) {
            newScale = clamp(newScale, MIN_SCALE, MAX_SCALE);
            const dx = fx - overlay.clientWidth / 2;
            const dy = fy - overlay.clientHeight / 2;
            const k = newScale / scale;
            tx = dx - k * (dx - tx);
            ty = dy - k * (dy - ty);
            scale = newScale;
            clampPan();
            applyTransform();
        }

        function toggleZoom(x, y) {
            if (scale > 1.05) resetZoom();
            else zoomAt(TAP_ZOOM, x, y);
        }

        function openLightbox(thumb) {
            pointers.clear();
            pinchStart = null;
            ratio = (thumb.naturalWidth && thumb.naturalHeight) ? thumb.naturalWidth / thumb.naturalHeight : 0;

            const small = thumb.currentSrc || thumb.src;
            const big = small.replace('w_900', 'w_2400'); // versión grande de Cloudinary (si aplica)
            lbImg.alt = thumb.alt || '';
            lbImg.src = small;                            // se ve al instante con la miniatura ya cargada
            fitImage();
            resetZoom();
            overlay.classList.add('active');
            document.body.classList.add('lightbox-open');

            if (big !== small) {
                lbImg.dataset.big = big;
                const hi = new Image();
                hi.onload = () => {
                    // solo cambia si sigue abierta esta misma foto
                    if (lbImg.dataset.big === big && overlay.classList.contains('active')) lbImg.src = big;
                };
                hi.src = big;
            }
        }

        function closeLightbox() {
            overlay.classList.remove('active');
            document.body.classList.remove('lightbox-open');
            pointers.clear();
            pinchStart = null;
            lbImg.classList.remove('dragging');
            lbImg.dataset.big = '';
            resetZoom();
        }

        lightboxTargets.forEach(img => {
            img.style.cursor = 'zoom-in';
            img.addEventListener('click', () => {
                if (suppressNextClick) { suppressNextClick = false; return; }
                openLightbox(img);
            });
        });

        function beginPan(x, y) {
            panStart = { x, y, tx, ty };
        }

        function beginPinch() {
            const [a, b] = [...pointers.values()];
            const cx = overlay.clientWidth / 2, cy = overlay.clientHeight / 2;
            const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
            pinchStart = {
                dist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
                scale,
                ux: (mx - cx - tx) / scale,   // punto de la foto bajo los dedos
                uy: (my - cy - ty) / scale
            };
        }

        function handleTap(e) {
            if (!gesture.onImage) { closeLightbox(); return; }    // toque en lo oscuro: cerrar
            if (e.pointerType === 'mouse') { toggleZoom(e.clientX, e.clientY); return; }
            const now = performance.now();
            if (now - lastTap.time < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
                toggleZoom(e.clientX, e.clientY);                 // doble toque
                lastTap.time = -1e9;
            } else {
                lastTap = { time: now, x: e.clientX, y: e.clientY };
            }
        }

        overlay.addEventListener('pointerdown', (e) => {
            if (!overlay.classList.contains('active')) return;
            if (e.pointerType === 'mouse' && e.button !== 0) return;
            if (pointers.size >= 2) return;
            e.preventDefault();
            overlay.setPointerCapture(e.pointerId);
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
            lbImg.classList.add('dragging');

            if (pointers.size === 1) {
                gesture = {
                    moved: false, multi: false, onImage: e.target === lbImg,
                    startTime: performance.now(), startX: e.clientX, startY: e.clientY
                };
                beginPan(e.clientX, e.clientY);
            } else {
                gesture.multi = true;
                beginPinch();
            }
        });

        overlay.addEventListener('pointermove', (e) => {
            if (!pointers.has(e.pointerId)) return;
            pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

            if (pointers.size === 2 && pinchStart) {
                // Pellizco: zoom hacia el punto entre los dos dedos + mover con ellos
                const [a, b] = [...pointers.values()];
                const dist = Math.hypot(a.x - b.x, a.y - b.y);
                const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
                const cx = overlay.clientWidth / 2, cy = overlay.clientHeight / 2;
                scale = clamp(pinchStart.scale * dist / pinchStart.dist, MIN_SCALE, MAX_SCALE);
                tx = mx - cx - scale * pinchStart.ux;
                ty = my - cy - scale * pinchStart.uy;
                gesture.moved = true;
                clampPan();
                applyTransform();
            } else if (pointers.size === 1) {
                // Un dedo (o el mouse): mover la foto si está ampliada
                if (Math.hypot(e.clientX - gesture.startX, e.clientY - gesture.startY) > TAP_SLOP) gesture.moved = true;
                if (scale > 1) {
                    tx = panStart.tx + (e.clientX - panStart.x);
                    ty = panStart.ty + (e.clientY - panStart.y);
                    clampPan();
                    applyTransform();
                }
            }
        });

        function endPointer(e) {
            if (!pointers.has(e.pointerId)) return;
            pointers.delete(e.pointerId);
            if (overlay.hasPointerCapture(e.pointerId)) overlay.releasePointerCapture(e.pointerId);

            if (pointers.size === 1) {
                // Se levantó un dedo del pellizco: sigue moviendo con el que queda
                const p = [...pointers.values()][0];
                beginPan(p.x, p.y);
                gesture.moved = true;
                pinchStart = null;
            } else if (pointers.size === 0) {
                lbImg.classList.remove('dragging');
                pinchStart = null;
                const quick = performance.now() - gesture.startTime < 400;
                if (e.type === 'pointerup' && !gesture.moved && !gesture.multi && quick) {
                    handleTap(e);
                } else if (scale < 1.02) {
                    resetZoom();
                }
            }
        }
        overlay.addEventListener('pointerup', endPointer);
        overlay.addEventListener('pointercancel', endPointer);

        // Rueda del mouse (o pellizco en el trackpad): zoom hacia el cursor
        overlay.addEventListener('wheel', (e) => {
            if (!overlay.classList.contains('active')) return;
            e.preventDefault();
            const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
            zoomAt(scale * factor, e.clientX, e.clientY);
        }, { passive: false });

        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && overlay.classList.contains('active')) closeLightbox();
        });

        window.addEventListener('resize', () => {
            if (!overlay.classList.contains('active')) return;
            fitImage();
            clampPan();
            applyTransform();
        });
    }

    // ------------------------------------------------------------
    // Arrastrar para desplazarse en las tiras .collage-scroll
    // (clic izquierdo o botón central del mouse). La scrollbar nativa
    // está oculta por CSS. En pantallas táctiles se desliza con el dedo.
    // ------------------------------------------------------------
    document.querySelectorAll('.collage-scroll').forEach(container => {
        let isPanning = false;
        let panMoved = false;
        let panStartX = 0;
        let scrollStart = 0;
        const PAN_THRESHOLD = 4; // px: por debajo de esto, cuenta como clic sobre la foto

        function startPan(clientX) {
            isPanning = true;
            panMoved = false;
            panStartX = clientX;
            scrollStart = container.scrollLeft;
            container.classList.add('panning');
        }

        function movePan(clientX) {
            if (!isPanning) return;
            const dx = clientX - panStartX;
            if (Math.abs(dx) > PAN_THRESHOLD) panMoved = true;
            container.scrollLeft = scrollStart - dx;
        }

        function endPan() {
            if (!isPanning) return;
            isPanning = false;
            container.classList.remove('panning');
            if (panMoved) {
                // que el clic que sigue a un arrastre no abra el lightbox
                suppressNextClick = true;
                setTimeout(() => { suppressNextClick = false; }, 50);
            }
        }

        container.addEventListener('mousedown', (e) => {
            if (e.button !== 0 && e.button !== 1) return; // botón izquierdo o central
            e.preventDefault(); // también evita el icono de autoscroll del botón central
            startPan(e.clientX);
        });

        window.addEventListener('mousemove', (e) => movePan(e.clientX));
        window.addEventListener('mouseup', endPan);
        window.addEventListener('mouseleave', endPan);
    });

        // ------------------------------------------------------------
    // Disuasión de descargas: sin menú de clic derecho ni arrastrar
    // las fotos hacia el escritorio.
    // ------------------------------------------------------------
    document.addEventListener('contextmenu', (e) => {
        if (e.target.closest('.collage-item, .lightbox-overlay')) e.preventDefault();
    });
    document.addEventListener('dragstart', (e) => {
        if (e.target.tagName === 'IMG') e.preventDefault();
    });
});