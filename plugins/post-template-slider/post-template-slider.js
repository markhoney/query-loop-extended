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
		let positions = [];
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

		const getMaxScroll = () => Math.max(0, slider.scrollWidth - slider.clientWidth);
		const clampOffset = (offset) => Math.max(0, Math.min(getMaxScroll(), offset));
		const getPositions = () => {
			const candidates = [
				0,
				getMaxScroll(),
				...slides.map((slide) => clampOffset(slide.offsetLeft - slider.offsetLeft)),
			].sort((a, b) => a - b);
			const unique = [];
			for (const offset of candidates) {
				if (!unique.length || Math.abs(offset - unique[unique.length - 1]) > 1) {
					unique.push(offset);
				}
			}
			return unique;
		};
		const lastIndex = () => Math.max(0, positions.length - 1);
		const nearestIndex = () => {
			return positions.reduce((nearest, offset, index) => {
				const distance = Math.abs(offset - slider.scrollLeft);
				return distance < nearest.distance ? { index, distance } : nearest;
			}, { index: 0, distance: Infinity }).index;
		};
		const updateButtons = () => {
			if (slider.dataset.ptsLoop === 'true') {
				previous.disabled = false;
				next.disabled = false;
				return;
			}
			previous.disabled = current <= 0;
			next.disabled = current >= lastIndex();
		};
		const update = () => {
			current = nearestIndex();
			dots.querySelectorAll('button').forEach((dot, index) => {
				dot.setAttribute('aria-current', index === current ? 'true' : 'false');
			});
			updateButtons();
		};
		const renderDots = () => {
			dots.textContent = '';
			if (slider.dataset.ptsDots !== 'true' || positions.length <= 1) {
				return;
			}
			positions.forEach((offset, index) => {
				const dot = button(
					'pts-slider-dot',
					(settings.slide || 'Go to slide %d').replace('%d', String(index + 1)),
					''
				);
				dot.addEventListener('click', () => animateTo(offset));
				dots.appendChild(dot);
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
			const last = lastIndex();
			let index = requestedIndex;
			if (loop) {
				index = index < 0 ? last : index % (last + 1);
			} else {
				index = Math.max(0, Math.min(last, index));
			}
			current = index;
			animateTo(positions[index] ?? 0);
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
		positions = getPositions();
		renderDots();

		if (positions.length > 1 && slider.dataset.ptsArrows === 'true') {
			nav.classList.add(`pts-slider-nav--arrows-${slider.dataset.ptsArrowPosition || 'sides'}`);
			nav.appendChild(previous);
			nav.appendChild(dots);
			nav.appendChild(next);
		} else if (positions.length > 1 && slider.dataset.ptsDots === 'true') {
			nav.classList.remove('pts-slider-nav--arrows-sides', 'pts-slider-nav--arrows-below');
			nav.appendChild(dots);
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

		window.addEventListener('resize', () => window.requestAnimationFrame(() => {
			positions = getPositions();
			renderDots();
			if (nav.children.length === 0 && positions.length > 1) {
				if (slider.dataset.ptsArrows === 'true') {
					nav.classList.add(`pts-slider-nav--arrows-${slider.dataset.ptsArrowPosition || 'sides'}`);
					nav.appendChild(previous);
					nav.appendChild(dots);
					nav.appendChild(next);
				} else if (slider.dataset.ptsDots === 'true') {
					nav.classList.remove('pts-slider-nav--arrows-sides', 'pts-slider-nav--arrows-below');
					nav.appendChild(dots);
				}
				if (!wrapper.contains(nav) && nav.children.length) {
					wrapper.appendChild(nav);
				}
			}
			update();
		}), { passive: true });
		update();
		start();
	};

	const start = (root = document) => root.querySelectorAll(SELECTOR).forEach(initialize);
	const observe = () => {
		if (!document.body || typeof MutationObserver === 'undefined') {
			return;
		}
		const observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.type === 'attributes' && mutation.target instanceof Element) {
					if (mutation.target.matches?.(SELECTOR)) {
						initialize(mutation.target);
					}
					continue;
				}
				if (mutation.target instanceof Element && mutation.target.matches?.(SELECTOR)) {
					initialize(mutation.target);
				}
				for (const node of mutation.addedNodes) {
					if (!(node instanceof Element)) {
						continue;
					}
					if (node.matches?.(SELECTOR)) {
						initialize(node);
					}
					start(node);
				}
			}
		});
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ['class', 'data-pts-slider'],
		});
	};
	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', () => {
			start();
			observe();
		}, { once: true });
	} else {
		start();
		observe();
	}
})();

