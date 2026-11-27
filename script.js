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
    // Lightbox: click a project photo to open it floating over a
    // dark backdrop. Click/wheel-zoom, drag to pan once zoomed,
    // click outside or Esc to close. No frame, no arrows.
    // Only applies to plain (non-linked) .collage-item images —
    // the home page's .collage-item <a> tiles keep navigating.
    // ------------------------------------------------------------
    const lightboxTargets = document.querySelectorAll('div.collage-item img');
    let suppressNextClick = false; // set by the pan-to-scroll handler below

    if (lightboxTargets.length) {
        const overlay = document.createElement('div');
        overlay.className = 'lightbox-overlay';
        const lbImg = document.createElement('img');
        overlay.appendChild(lbImg);
        document.body.appendChild(overlay);

        let scale = 1, originX = 0, originY = 0;
        let isDragging = false, dragStartX = 0, dragStartY = 0, startOriginX = 0, startOriginY = 0;
        let dragMoved = false;
        const DRAG_THRESHOLD = 4; // px — below this, treat it as a click, not a drag
        const MIN_SCALE = 1, MAX_SCALE = 4, ZOOM_STEP = 1.6;

        function applyTransform() {
            lbImg.style.transform = `translate(${originX}px, ${originY}px) scale(${scale})`;
            lbImg.classList.toggle('zoomed', scale > 1);
        }

        function resetZoom() {
            scale = 1;
            originX = 0;
            originY = 0;
            applyTransform();
        }

        function openLightbox(src, alt) {
            lbImg.src = src;
            lbImg.alt = alt || '';
            resetZoom();
            overlay.classList.add('active');
            document.body.classList.add('lightbox-open');
        }

        function closeLightbox() {
            overlay.classList.remove('active');
            document.body.classList.remove('lightbox-open');
            resetZoom();
        }

        lightboxTargets.forEach(img => {
            img.style.cursor = 'zoom-in';
            img.addEventListener('click', () => {
            if (suppressNextClick) { suppressNextClick = false; return; }
            const big = img.src.replace('w_900', 'w_2400');
            openLightbox(img.src, img.alt);   // se ve al instante con la miniatura ya cargada
            lbImg.dataset.big = big;
            const hi = new Image();
            hi.onload = () => {
                // solo cambia si sigue abierta esta misma foto
                if (lbImg.dataset.big === big && overlay.classList.contains('active')) lbImg.src = big;
            };
            hi.src = big;
            });
        });

        // Click the image: toggle zoomed <-> fit. Click the dark
        // backdrop (not the image): close. A click that lands right
        // after a drag (dragMoved) is ignored — it's not a real click.
        overlay.addEventListener('click', (e) => {
            if (dragMoved) {
                dragMoved = false;
                return;
            }
            if (e.target === lbImg) {
                if (scale > 1) {
                    resetZoom();
                } else {
                    scale = ZOOM_STEP;
                    applyTransform();
                }
            } else {
                closeLightbox();
            }
        });

        // Mouse wheel: zoom in/out, clamped
        overlay.addEventListener('wheel', (e) => {
            if (!overlay.classList.contains('active')) return;
            e.preventDefault();
            const delta = e.deltaY < 0 ? 0.15 : -0.15;
            scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale + delta));
            if (scale === MIN_SCALE) { originX = 0; originY = 0; }
            applyTransform();
        }, { passive: false });

        // Drag to pan once zoomed in
        lbImg.addEventListener('mousedown', (e) => {
            if (scale <= 1) return;
            isDragging = true;
            dragMoved = false;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            startOriginX = originX;
            startOriginY = originY;
            lbImg.classList.add('dragging');
            e.preventDefault();
        });

        window.addEventListener('mousemove', (e) => {
            if (!isDragging) return;
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            if (Math.abs(dx) > DRAG_THRESHOLD || Math.abs(dy) > DRAG_THRESHOLD) {
                dragMoved = true;
            }
            originX = startOriginX + dx;
            originY = startOriginY + dy;
            applyTransform();
        });

        window.addEventListener('mouseup', () => {
            isDragging = false;
            lbImg.classList.remove('dragging');
        });

        // Esc closes
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && overlay.classList.contains('active')) {
                closeLightbox();
            }
        });
    }

    // ------------------------------------------------------------
    // Drag-to-pan for .collage-scroll strips (left-click-drag or
    // middle-click-drag), with the native scrollbar hidden via CSS.
    // ------------------------------------------------------------
    document.querySelectorAll('.collage-scroll').forEach(container => {
        let isPanning = false;
        let panMoved = false;
        let panStartX = 0;
        let scrollStart = 0;
        const PAN_THRESHOLD = 4; // px — below this, it still counts as a click on the image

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
            if (panMoved) suppressNextClick = true; // don't let the trailing click open the lightbox
        }

        container.addEventListener('mousedown', (e) => {
            if (e.button !== 0 && e.button !== 1) return; // left button or middle/scroll button only
            e.preventDefault(); // also stops the native middle-click autoscroll icon
            startPan(e.clientX);
        });

        window.addEventListener('mousemove', (e) => movePan(e.clientX));
        window.addEventListener('mouseup', endPan);
        window.addEventListener('mouseleave', endPan);
    });
});