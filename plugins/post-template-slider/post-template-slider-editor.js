(() => {
	const { addFilter } = wp.hooks;
	const { createElement, Fragment, useEffect } = wp.element;
	const { BlockControls, InspectorControls } = wp.blockEditor;
	const { PanelBody, RangeControl, SelectControl, ToggleControl, ToolbarButton, ToolbarGroup } = wp.components;
	const { createHigherOrderComponent } = wp.compose;
	const { __ } = wp.i18n;

	const defaults = {
		ptsSlider: { type: 'boolean', default: false },
		ptsSlides: { type: 'number', default: 3 },
		ptsSlidesTablet: { type: 'number', default: 2 },
		ptsSlidesMobile: { type: 'number', default: 1 },
		ptsEqualHeight: { type: 'boolean', default: true },
		ptsArrows: { type: 'boolean', default: true },
		ptsArrowPosition: { type: 'string', default: 'sides' },
		ptsArrowStyle: { type: 'string', default: 'round' },
		ptsDots: { type: 'boolean', default: true },
		ptsLoop: { type: 'boolean', default: true },
		ptsAutoplay: { type: 'boolean', default: false },
		ptsAutoplayDelay: { type: 'number', default: 5000 },
		ptsPauseOnHover: { type: 'boolean', default: true },
		ptsSpeed: { type: 'number', default: 400 },
		ptsDraggable: { type: 'boolean', default: true },
	};

	const sliderStyle = (attributes) => {
		const gap = 'var(--wp--style--block-gap, 24px)';
		const width = (count) => {
			const gaps = Array.from({ length: Math.max(0, count - 1) }, () => gap);
			return count === 1 ? '100%' : `calc((100% - ${gaps.join(' - ')}) / ${count})`;
		};
		return {
			'--pts-slide-width': width(Number(attributes.ptsSlides ?? 3)),
			'--pts-slide-width-tablet': width(Number(attributes.ptsSlidesTablet ?? 2)),
			'--pts-slide-width-mobile': width(Number(attributes.ptsSlidesMobile ?? 1)),
		};
	};

	const ensureEditorRuntime = () => {
		const iframe = document.querySelector('iframe[name="editor-canvas"]');
		const doc = iframe?.contentDocument;
		if (!doc) {
			return false;
		}
		if (doc.getElementById('pts-runtime-exec')) {
			return true;
		}
		const source = doc.querySelector('script[src*="post-template-slider.js"]')?.getAttribute('src');
		if (!source) {
			return false;
		}
		const runtime = doc.createElement('script');
		runtime.id = 'pts-runtime-exec';
		runtime.src = source;
		runtime.defer = true;
		doc.body.appendChild(runtime);
		return true;
	};

	if (wp?.blocks?.registerBlockVariation) {
		wp.blocks.registerBlockVariation('core/post-template', {
			name: 'post-template-slider',
			title: __('Post Template Slider', 'post-template-slider'),
			description: __('A Post Template preconfigured with slider behavior.', 'post-template-slider'),
			icon: 'images-alt2',
			scope: ['inserter'],
			isActive: ['ptsSlider'],
			attributes: {
				ptsSlider: true,
				ptsSlides: 3,
				ptsSlidesTablet: 2,
				ptsSlidesMobile: 1,
				ptsEqualHeight: true,
				ptsArrows: true,
				ptsArrowPosition: 'sides',
				ptsArrowStyle: 'round',
				ptsDots: true,
				ptsLoop: true,
				ptsAutoplay: false,
				ptsAutoplayDelay: 5000,
				ptsPauseOnHover: true,
				ptsSpeed: 400,
				ptsDraggable: true,
			},
		});
	}

	addFilter(
		'blocks.registerBlockType',
		'post-template-slider/attributes',
		(settings, name) => {
			if (name !== 'core/post-template') {
				return settings;
			}
			return {
				...settings,
				attributes: { ...settings.attributes, ...defaults },
				supports: {
					...settings.supports,
					align: true,
					anchor: true,
					shadow: true,
					color: {
						...settings.supports?.color,
						background: true,
						gradients: true,
						link: true,
						text: true,
					},
					border: {
						...settings.supports?.border,
						color: true,
						radius: true,
						style: true,
						width: true,
					},
					dimensions: {
						...settings.supports?.dimensions,
						minHeight: true,
					},
					spacing: {
						...settings.supports?.spacing,
						blockGap: true,
						margin: true,
						padding: true,
					},
					typography: {
						...settings.supports?.typography,
						fontSize: true,
						lineHeight: true,
						letterSpacing: true,
						textAlign: true,
						textDecoration: true,
						textTransform: true,
					},
				},
			};
		}
	);

	addFilter(
		'editor.BlockEdit',
		'post-template-slider/controls',
		createHigherOrderComponent((BlockEdit) => (props) => {
			if (props.name !== 'core/post-template') {
				return createElement(BlockEdit, props);
			}

			const attributes = props.attributes || {};
			const set = (key, value) => props.setAttributes({ [key]: value });
			const toggle = (attribute, label, help = '') => createElement(ToggleControl, {
				label,
				help,
				checked: attributes[attribute],
				onChange: (value) => set(attribute, value),
			});
			useEffect(() => {
				if (!attributes.ptsSlider) {
					return undefined;
				}
				let attempts = 0;
				let timer = null;
				const tryInject = () => {
					if (ensureEditorRuntime() || attempts >= 20) {
						return;
					}
					attempts += 1;
					timer = window.setTimeout(tryInject, 250);
				};
				tryInject();
				return () => {
					if (timer) {
						window.clearTimeout(timer);
					}
				};
			}, [attributes.ptsSlider]);

			return createElement(Fragment, null,
				createElement(BlockEdit, props),
				createElement(BlockControls, null,
					createElement(ToolbarGroup, null,
						createElement(ToolbarButton, {
							icon: 'images-alt2',
							label: __('Slider view', 'post-template-slider'),
							showTooltip: true,
							isPressed: !!attributes.ptsSlider,
							onClick: () => set('ptsSlider', !attributes.ptsSlider),
						})
					)
				),
				createElement(InspectorControls, null,
					attributes.ptsSlider && createElement(PanelBody, {
						title: __('Post Slider', 'post-template-slider'),
						initialOpen: false,
					},
						createElement(Fragment, null,
							createElement(RangeControl, {
								label: __('Slides on desktop', 'post-template-slider'),
								min: 1, max: 6, value: attributes.ptsSlides,
								onChange: (value) => set('ptsSlides', value),
							}),
							createElement(RangeControl, {
								label: __('Slides on tablet', 'post-template-slider'),
								min: 1, max: 6, value: attributes.ptsSlidesTablet,
								onChange: (value) => set('ptsSlidesTablet', value),
							}),
							createElement(RangeControl, {
								label: __('Slides on mobile', 'post-template-slider'),
								min: 1, max: 6, value: attributes.ptsSlidesMobile,
								onChange: (value) => set('ptsSlidesMobile', value),
							}),
							toggle('ptsEqualHeight', __('Equal slide heights', 'post-template-slider'))
						)
					),
					attributes.ptsSlider && createElement(PanelBody, {
						title: __('Slider navigation', 'post-template-slider'),
						initialOpen: false,
					},
						toggle('ptsArrows', __('Show arrow buttons', 'post-template-slider')),
						attributes.ptsArrows && createElement(SelectControl, {
							label: __('Arrow position', 'post-template-slider'),
							value: attributes.ptsArrowPosition,
							options: [
								{ label: __('Sides', 'post-template-slider'), value: 'sides' },
								{ label: __('Below', 'post-template-slider'), value: 'below' },
							],
							onChange: (value) => set('ptsArrowPosition', value),
						}),
						attributes.ptsArrows && createElement(SelectControl, {
							label: __('Arrow shape', 'post-template-slider'),
							value: attributes.ptsArrowStyle,
							options: [
								{ label: __('Round', 'post-template-slider'), value: 'round' },
								{ label: __('Square', 'post-template-slider'), value: 'square' },
							],
							onChange: (value) => set('ptsArrowStyle', value),
						}),
						toggle('ptsDots', __('Show position dots', 'post-template-slider')),
						toggle('ptsLoop', __('Loop at the ends', 'post-template-slider')),
						toggle('ptsDraggable', __('Drag with a mouse', 'post-template-slider'))
					),
					attributes.ptsSlider && createElement(PanelBody, {
						title: __('Slider motion', 'post-template-slider'),
						initialOpen: false,
					},
						toggle('ptsAutoplay', __('Autoplay', 'post-template-slider')),
						attributes.ptsAutoplay && createElement(RangeControl, {
							label: __('Autoplay delay (ms)', 'post-template-slider'),
							min: 1000, max: 15000, step: 500, value: attributes.ptsAutoplayDelay,
							onChange: (value) => set('ptsAutoplayDelay', value),
						}),
						attributes.ptsAutoplay && toggle('ptsPauseOnHover', __('Pause on hover and focus', 'post-template-slider')),
						createElement(RangeControl, {
							label: __('Transition duration (ms)', 'post-template-slider'),
							min: 100, max: 1500, step: 50, value: attributes.ptsSpeed,
							onChange: (value) => set('ptsSpeed', value),
						})
					)
				)
			);
		}, 'withPostTemplateSliderControls')
	);

	addFilter(
		'editor.BlockListBlock',
		'post-template-slider/editor-class',
		createHigherOrderComponent((BlockListBlock) => (props) => {
			if (props.name !== 'core/post-template' || !props.attributes.ptsSlider) {
				return createElement(BlockListBlock, props);
			}
			const classes = [
				'pts-slider--editor',
				'pts-slider',
				props.attributes.ptsEqualHeight ? 'pts-slider--equal-height' : 'pts-slider--natural-height',
				`pts-slider--arrows-${props.attributes.ptsArrowPosition || 'sides'}`,
			].filter(Boolean).join(' ');
			return createElement(BlockListBlock, {
				...props,
				wrapperProps: {
					...props.wrapperProps,
					className: [props.wrapperProps?.className, classes].filter(Boolean).join(' '),
					style: { ...props.wrapperProps?.style, ...sliderStyle(props.attributes) },
					'data-pts-slider': 'true',
					'data-pts-arrows': props.attributes.ptsArrows ? 'true' : 'false',
					'data-pts-dots': props.attributes.ptsDots ? 'true' : 'false',
					'data-pts-loop': props.attributes.ptsLoop ? 'true' : 'false',
					'data-pts-arrow-style': props.attributes.ptsArrowStyle || 'round',
					'data-pts-arrow-position': props.attributes.ptsArrowPosition || 'sides',
					'data-pts-autoplay': props.attributes.ptsAutoplay ? 'true' : 'false',
					'data-pts-delay': String(props.attributes.ptsAutoplayDelay ?? 5000),
					'data-pts-pause-hover': props.attributes.ptsPauseOnHover ? 'true' : 'false',
					'data-pts-speed': String(props.attributes.ptsSpeed ?? 400),
					'data-pts-draggable': props.attributes.ptsDraggable ? 'true' : 'false',
				},
			});
		}, 'withPostTemplateSliderEditorClass')
	);
})();
