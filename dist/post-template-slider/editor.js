(() => {
	const { addFilter } = wp.hooks;
	const { createElement, Fragment } = wp.element;
	const { InspectorControls } = wp.blockEditor;
	const { PanelBody, RangeControl, SelectControl, ToggleControl } = wp.components;
	const { createHigherOrderComponent } = wp.compose;
	const { __ } = wp.i18n;

	const defaults = {
		ptsSlider: { type: 'boolean', default: false },
		ptsSlides: { type: 'number', default: 3 },
		ptsSlidesTablet: { type: 'number', default: 2 },
		ptsSlidesMobile: { type: 'number', default: 1 },
		ptsGap: { type: 'number', default: 24 },
		ptsAlignment: { type: 'string', default: 'start' },
		ptsEqualHeight: { type: 'boolean', default: true },
		ptsImageRatio: { type: 'string', default: 'auto' },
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
		const gap = Number(attributes.ptsGap ?? 24);
		const width = (count) => `calc(${100 / count}% - ${(gap * (count - 1)) / count}px)`;
		return {
			'--pts-gap': `${gap}px`,
			'--pts-slide-width': width(Number(attributes.ptsSlides ?? 3)),
			'--pts-slide-width-tablet': width(Number(attributes.ptsSlidesTablet ?? 2)),
			'--pts-slide-width-mobile': width(Number(attributes.ptsSlidesMobile ?? 1)),
		};
	};

	addFilter(
		'blocks.registerBlockType',
		'post-template-slider/attributes',
		(settings, name) => name === 'core/post-template'
			? { ...settings, attributes: { ...settings.attributes, ...defaults } }
			: settings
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

			return createElement(Fragment, null,
				createElement(BlockEdit, props),
				createElement(InspectorControls, null,
					createElement(PanelBody, {
						title: __('Post Slider', 'post-template-slider'),
						initialOpen: false,
					},
						toggle('ptsSlider', __('Enable slider', 'post-template-slider'), __('Displays the Post Template items as a responsive carousel.', 'post-template-slider')),
						attributes.ptsSlider && createElement(Fragment, null,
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
							createElement(RangeControl, {
								label: __('Gap', 'post-template-slider'),
								min: 0, max: 96, value: attributes.ptsGap,
								onChange: (value) => set('ptsGap', value),
							}),
							createElement(SelectControl, {
								label: __('Content alignment', 'post-template-slider'),
								value: attributes.ptsAlignment,
								options: [
									{ label: __('Start', 'post-template-slider'), value: 'start' },
									{ label: __('Center', 'post-template-slider'), value: 'center' },
									{ label: __('End', 'post-template-slider'), value: 'end' },
								],
								onChange: (value) => set('ptsAlignment', value),
							}),
							toggle('ptsEqualHeight', __('Equal slide heights', 'post-template-slider')),
							createElement(SelectControl, {
								label: __('Featured image ratio', 'post-template-slider'),
								value: attributes.ptsImageRatio,
								options: [
									{ label: __('Original', 'post-template-slider'), value: 'auto' },
									{ label: '1:1', value: '1-1' },
									{ label: '4:3', value: '4-3' },
									{ label: '3:2', value: '3-2' },
									{ label: '16:9', value: '16-9' },
								],
								onChange: (value) => set('ptsImageRatio', value),
							})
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
				props.className,
				'pts-slider',
				'pts-slider--editor',
				props.attributes.ptsEqualHeight ? 'pts-slider--equal-height' : 'pts-slider--natural-height',
				`pts-slider--align-${props.attributes.ptsAlignment || 'start'}`,
			].filter(Boolean).join(' ');
			return createElement(BlockListBlock, {
				...props,
				wrapperProps: {
					...props.wrapperProps,
					className: [props.wrapperProps?.className, classes].filter(Boolean).join(' '),
					style: { ...props.wrapperProps?.style, ...sliderStyle(props.attributes) },
					'data-pts-image-ratio': props.attributes.ptsImageRatio,
				},
			});
		}, 'withPostTemplateSliderEditorClass')
	);
})();

