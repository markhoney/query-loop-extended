(() => {
	const SELECTOR = '.pts-slider[data-pts-slider="true"]';
	const settings = window.postTemplateSlider || {};

	const button = (className, label, text) => {
		const element = document.createElement('button');
		element.type = 'button';
		element.className = className;
		element.setAttribute('aria-label', label);
		element.textContent = text;
		return element;
	};

	const initialize = (slider) => {
		if (slider.dataset.ptsInitialized === 'true' || slider.children.length < 2) {
			return;
		}

		const slides = Array.from(slider.children);
		const wrapper = document.createElement('div');
		const nav = document.createElement('div');
		const dots = document.createElement('div');
		const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let current = 0;
		let timer = null;
		let dragStartX = 0;
		let dragStartScroll = 0;
		let dragging = false;
		let suppressClick = false;
		let animationFrame = null;

		slider.dataset.ptsInitialized = 'true';
		slider.setAttribute('tabindex', '0');
		slider.setAttribute('aria-label', settings.carousel || 'Posts slider');
		slides.forEach((slide, index) => {
			slide.setAttribute('aria-label', `${index + 1} / ${slides.length}`);
			slide.setAttribute('aria-roledescription', 'slide');
		});

		wrapper.className = 'pts-slider-wrapper';
		nav.className = 'pts-slider-nav';
		dots.className = 'pts-slider-dots';
		slider.parentNode.insertBefore(wrapper, slider);
		wrapper.appendChild(slider);

		const maxIndex = () => {
			const maxScroll = Math.max(0, slider.scrollWidth - slider.clientWidth);
			return slides.reduce((closest, slide, index) => {
				const distance = Math.abs(slide.offsetLeft - slider.offsetLeft - maxScroll);
				return distance < closest.distance ? { index, distance } : closest;
			}, { index: 0, distance: Infinity }).index;
		};

		const nearestIndex = () => {
			return slides.reduce((nearest, slide, index) => {
				const distance = Math.abs(slide.offsetLeft - slider.offsetLeft - slider.scrollLeft);
				return distance < nearest.distance ? { index, distance } : nearest;
			}, { index: 0, distance: Infinity }).index;
		};

		const update = () => {
			current = nearestIndex();
			dots.querySelectorAll('button').forEach((dot, index) => {
				dot.setAttribute('aria-current', index === current ? 'true' : 'false');
			});
		};

		const animateTo = (target) => {
			const duration = Number(slider.dataset.ptsSpeed) || 400;
			const start = slider.scrollLeft;
			const destination = Math.max(0, Math.min(target, slider.scrollWidth - slider.clientWidth));
			if (animationFrame) {
				window.cancelAnimationFrame(animationFrame);
			}
			if (reducedMotion.matches || start === destination) {
				slider.classList.remove('pts-slider--animating');
				slider.scrollLeft = destination;
				update();
				return;
			}

			slider.classList.add('pts-slider--animating');
			const startedAt = performance.now();
			const animate = (time) => {
				const progress = Math.min(1, (time - startedAt) / duration);
				const eased = 1 - ((1 - progress) ** 3);
				slider.scrollLeft = start + ((destination - start) * eased);
				if (progress < 1) {
					animationFrame = window.requestAnimationFrame(animate);
				} else {
					animationFrame = null;
					slider.classList.remove('pts-slider--animating');
					update();
				}
			};
			animationFrame = window.requestAnimationFrame(animate);
		};

		const goTo = (requestedIndex) => {
			const loop = slider.dataset.ptsLoop === 'true';
			const last = maxIndex();
			let index = requestedIndex;
			if (loop) {
				index = index < 0 ? last : index % (last + 1);
			} else {
				index = Math.max(0, Math.min(last, index));
			}
			current = index;
			animateTo(slides[index].offsetLeft - slider.offsetLeft);
		};

		const previous = button(
			`pts-slider-button pts-slider-button--previous pts-slider-button--${slider.dataset.ptsArrowStyle || 'round'}`,
			settings.previous || 'Previous slide',
			'←'
		);
		const next = button(
			`pts-slider-button pts-slider-button--next pts-slider-button--${slider.dataset.ptsArrowStyle || 'round'}`,
			settings.next || 'Next slide',
			'→'
		);
		previous.addEventListener('click', () => goTo(current - 1));
		next.addEventListener('click', () => goTo(current + 1));

		if (slider.dataset.ptsArrows === 'true') {
			nav.appendChild(previous);
			nav.appendChild(dots);
			nav.appendChild(next);
		} else if (slider.dataset.ptsDots === 'true') {
			nav.appendChild(dots);
		}

		if (slider.dataset.ptsDots === 'true') {
			slides.forEach((slide, index) => {
				const dot = button(
					'pts-slider-dot',
					(settings.slide || 'Go to slide %d').replace('%d', String(index + 1)),
					''
				);
				dot.addEventListener('click', () => goTo(index));
				dots.appendChild(dot);
			});
		}
		if (nav.children.length) {
			wrapper.appendChild(nav);
		}

		slider.addEventListener('scroll', () => window.requestAnimationFrame(update), { passive: true });
		slider.addEventListener('keydown', (event) => {
			if (event.key === 'ArrowLeft') {
				event.preventDefault();
				goTo(current - 1);
			} else if (event.key === 'ArrowRight') {
				event.preventDefault();
				goTo(current + 1);
			}
		});

		const stop = () => {
			if (timer) {
				window.clearInterval(timer);
				timer = null;
			}
		};
		const start = () => {
			stop();
			if (slider.dataset.ptsAutoplay !== 'true' || reducedMotion.matches || document.hidden) {
				return;
			}
			timer = window.setInterval(() => goTo(current + 1), Number(slider.dataset.ptsDelay) || 5000);
		};
		if (slider.dataset.ptsPauseHover === 'true') {
			wrapper.addEventListener('mouseenter', stop);
			wrapper.addEventListener('mouseleave', start);
		}
		wrapper.addEventListener('focusin', stop);
		wrapper.addEventListener('focusout', start);
		document.addEventListener('visibilitychange', start);
		reducedMotion.addEventListener?.('change', start);

		if (slider.dataset.ptsDraggable === 'true') {
			slider.addEventListener('pointerdown', (event) => {
				if (event.pointerType !== 'mouse' || event.button !== 0) {
					return;
				}
				if (animationFrame) {
					window.cancelAnimationFrame(animationFrame);
					animationFrame = null;
					slider.classList.remove('pts-slider--animating');
				}
				dragging = true;
				suppressClick = false;
				dragStartX = event.clientX;
				dragStartScroll = slider.scrollLeft;
				slider.setPointerCapture(event.pointerId);
				slider.classList.add('pts-slider--dragging');
			});
			slider.addEventListener('pointermove', (event) => {
				if (!dragging) {
					return;
				}
				const distance = event.clientX - dragStartX;
				suppressClick = suppressClick || Math.abs(distance) > 5;
				slider.scrollLeft = dragStartScroll - distance;
			});
			const endDrag = (event) => {
				dragging = false;
				slider.classList.remove('pts-slider--dragging');
				if (slider.hasPointerCapture(event.pointerId)) {
					slider.releasePointerCapture(event.pointerId);
				}
			};
			slider.addEventListener('pointerup', endDrag);
			slider.addEventListener('pointercancel', endDrag);
			slider.addEventListener('click', (event) => {
				if (suppressClick) {
					event.preventDefault();
					event.stopPropagation();
					suppressClick = false;
				}
			}, true);
		}

		window.addEventListener('resize', () => window.requestAnimationFrame(update), { passive: true });
		update();
		start();
	};

	const start = () => document.querySelectorAll(SELECTOR).forEach(initialize);
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', start, { once: true });
	} else {
		start();
	}
})();

