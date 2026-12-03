(() => { // https://developer.wordpress.org/block-editor/how-to-guides/block-tutorial/extending-the-query-loop-block/

	const namespace = 'honeychurch/query-loop-extended';

	wp.blocks.registerBlockVariation('core/query', {
		name: namespace,
		title: 'Query Loop Extended',
		description: 'A Query Loop block with extended features for filtering and sorting posts.',
		// category: 'widgets',
		isActive: ['namespace'],
		scope: ['inserter'],
		icon: 'share-alt',
		innerBlocks: [
			[
				'core/post-template',
				// {layout: {type: 'grid', columns: 3}},
				{},
				[['core/group', {}, [['core/post-title'], ['core/post-excerpt']]]],
			],
		],
		attributes: {
			namespace,
			query: {
				perPage: 3,
				pages: 0,
				offset: 0,
				// postType: 'book',
				order: 'desc',
				orderBy: 'date',
				author: '',
				search: '',
				exclude: [],
				sticky: '',
				inherit: false,
				relationship: '',
				match: '',
				match_mode: 'any',
				match_intent: 'same',
				sticky_mode: '',
				meta_filter_key: '',
				meta_filter_compare: '=',
				meta_filter_value: '',
				meta_filter_type: 'CHAR',
				length_field: '',
				length_min: '',
				length_max: '',
				order_rules: [],
				meta_filters: [],
				meta_filters_relation: 'AND',
				length_filters: [],
				length_filters_relation: 'AND',
				pod_relationship: '',
				exclude_current: true,
				date_unit: 'month',
				date_range: 6,
				date_direction: 'within',
				date_relative: 'post',
				date_posts: 'post_date',
			},
		},
		supports: { // https://developer.wordpress.org/block-editor/reference-guides/block-api/block-supports/
			anchor: true,
			align: true,
			background: {
				backgroundImage: true,
				backgroundSize: true,
			},
			color: {
				gradients: true,
				heading: true,
				link: true,
			},
			dimensions: {
				aspectRatio: true,
				minHeight: true,
			},
			layout: {
				// allowSwitching: true,
				allowSizingOnChildren: false,
			},
			position: {
				sticky: true,
			},
			shadow: true,
			spacing: {
				margin: true,
				padding: true,
				blockGap: true,
			},
			typography: {
				fontSize: true,
				lineHeight: true,
				textAlign: true,
			},
		},
		allowedControls: [
			'inherit',
			'postType',
			// 'order',
			'sticky',
			'taxQuery',
			'author',
			'search',
			'exclude',
			'perPage',
			'pages',
			'offset',
			'sort',
		],
	});

	const customQueryControls = (BlockEdit) => (props) => { // https://codex.wordpress.org/WordPress_Query_Vars
		if (props.attributes.namespace !== namespace) return wp.element.createElement(BlockEdit, {key: "edit", ...props});
		const editorStore = wp.data && wp.data.select ? wp.data.select('core/editor') : null;
		const currentPostId = editorStore && editorStore.getCurrentPostId ? editorStore.getCurrentPostId() : null;
		const currentQuery = props.attributes.query || {};
		const buildDerivedArrays = (query) => {
			const nextQuery = {...query};
			const orderBy = nextQuery.orderBy || '';
			nextQuery.order_rules = orderBy ? [{by: orderBy, dir: (nextQuery.order || 'desc')}] : [];

			const metaKey = (nextQuery.meta_filter_key || '').trim();
			if (metaKey) {
				nextQuery.meta_filters_relation = 'AND';
				nextQuery.meta_filters = [{
					key: metaKey,
					compare: nextQuery.meta_filter_compare || '=',
					type: nextQuery.meta_filter_type || 'CHAR',
					value: nextQuery.meta_filter_value || '',
				}];
			} else {
				nextQuery.meta_filters_relation = 'AND';
				nextQuery.meta_filters = [];
			}

			const lengthField = nextQuery.length_field || '';
			const lengthMin = nextQuery.length_min ?? '';
			const lengthMax = nextQuery.length_max ?? '';
			if (lengthField && (lengthMin !== '' || lengthMax !== '')) {
				nextQuery.length_filters_relation = 'AND';
				nextQuery.length_filters = [{
					field: lengthField,
					min: lengthMin,
					max: lengthMax,
				}];
			} else {
				nextQuery.length_filters_relation = 'AND';
				nextQuery.length_filters = [];
			}

			return nextQuery;
		};
		const setQuery = (patch) => {
			const nextQuery = buildDerivedArrays({...props.attributes.query, ...patch});
			props.setAttributes({query: nextQuery});
		};
		if (currentPostId && currentQuery.post_id !== currentPostId) {
			props.setAttributes({query: buildDerivedArrays({...currentQuery, post_id: currentPostId})});
		}
		return wp.element.createElement(wp.element.Fragment, {}, [
			wp.element.createElement(BlockEdit, {key: "edit", ...props}),
			wp.element.createElement(wp.blockEditor.InspectorControls, {}, [

				// Filters to select what relationships posts should have to the current post

				wp.element.createElement(wp.components.PanelBody, {title: 'Restrict to', initialOpen: false}, [
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Posts that Are',
						options: [
							{label: 'None', value: ''},
							{label: 'Siblings', value: 'siblings'},
							{label: 'Children', value: 'children'},
							{label: 'Parents', value: 'parent'},
						],
						value: props.attributes.query.relationship || '',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, relationship: value}}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Match By',
						options: [
							{label: 'None', value: ''},
							{label: 'Author', value: 'author'},
							{label: 'Categories', value: 'category'},
							{label: 'Tags', value: 'tag'},
						],
						value: props.attributes.query.match || '',
						onChange: (value) => setQuery({match: value}),
					}),
					(props.attributes.query.match ? wp.element.createElement(wp.components.SelectControl, {
						label: 'Match Intent',
						options: [
							{label: 'Same', value: 'same'},
							{label: 'Different', value: 'different'},
						],
						value: props.attributes.query.match_intent || 'same',
						onChange: (value) => setQuery({match_intent: value}),
					}) : null),
					((props.attributes.query.match === 'category' || props.attributes.query.match === 'categories' || props.attributes.query.match === 'tag' || props.attributes.query.match === 'tags') ? wp.element.createElement(wp.components.SelectControl, {
						label: 'Match Mode',
						options: [
							{label: 'Any', value: 'any'},
							{label: 'All', value: 'all'},
						],
						value: props.attributes.query.match_mode || 'any',
						onChange: (value) => setQuery({match_mode: value}),
					}) : null),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Sticky Posts',
						options: [
							{label: 'Default', value: ''},
							{label: 'Only Sticky', value: 'only'},
							{label: 'Exclude Sticky', value: 'exclude'},
						],
						value: props.attributes.query.sticky_mode || '',
						onChange: (value) => setQuery({sticky_mode: value}),
					}),
					wp.element.createElement(wp.components.TextControl, {
						label: 'Posts in Pod Relationship Field',
						value: props.attributes.query.pod_relationship,
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, pod_relationship: value}}),
					}),
				]),

				wp.element.createElement(wp.components.PanelBody, {title: 'Meta Filter', initialOpen: false}, [
					wp.element.createElement(wp.components.TextControl, {
						label: 'Meta Key',
						value: props.attributes.query.meta_filter_key || '',
						onChange: (value) => setQuery({meta_filter_key: value}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Comparator',
						options: [
							{label: 'Equal (=)', value: '='},
							{label: 'Not Equal (!=)', value: '!='},
							{label: 'Greater Than (>)', value: '>'},
							{label: 'Greater or Equal (>=)', value: '>='},
							{label: 'Less Than (<)', value: '<'},
							{label: 'Less or Equal (<=)', value: '<='},
							{label: 'Contains (LIKE)', value: 'LIKE'},
							{label: 'Does Not Contain (NOT LIKE)', value: 'NOT LIKE'},
							{label: 'Exists', value: 'EXISTS'},
							{label: 'Does Not Exist', value: 'NOT EXISTS'},
						],
						value: props.attributes.query.meta_filter_compare || '=',
						onChange: (value) => setQuery({meta_filter_compare: value}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Value Type',
						options: [
							{label: 'Text', value: 'CHAR'},
							{label: 'Number', value: 'NUMERIC'},
							{label: 'Date', value: 'DATE'},
							{label: 'Date Time', value: 'DATETIME'},
							{label: 'Time', value: 'TIME'},
						],
						value: props.attributes.query.meta_filter_type || 'CHAR',
						onChange: (value) => setQuery({meta_filter_type: value}),
					}),
					((props.attributes.query.meta_filter_compare === 'EXISTS' || props.attributes.query.meta_filter_compare === 'NOT EXISTS') ? null : wp.element.createElement(wp.components.TextControl, {
						label: 'Meta Value',
						value: props.attributes.query.meta_filter_value || '',
						onChange: (value) => setQuery({meta_filter_value: value}),
					})),
				]),

				wp.element.createElement(wp.components.PanelBody, {title: 'Length Filter', initialOpen: false}, [
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Length Field',
						options: [
							{label: 'None', value: ''},
							{label: 'Title', value: 'title'},
							{label: 'Excerpt', value: 'excerpt'},
							{label: 'Content', value: 'content'},
						],
						value: props.attributes.query.length_field || '',
						onChange: (value) => setQuery({length_field: value}),
					}),
					wp.element.createElement(wp.components.TextControl, {
						label: 'Minimum Length (characters)',
						value: props.attributes.query.length_min || '',
						onChange: (value) => setQuery({length_min: value}),
					}),
					wp.element.createElement(wp.components.TextControl, {
						label: 'Maximum Length (characters)',
						value: props.attributes.query.length_max || '',
						onChange: (value) => setQuery({length_max: value}),
					}),
				]),

				// Filters for including only certain posts

				wp.element.createElement(wp.components.PanelBody, {title: 'Include Only', initialOpen: false}, [
					/* wp.element.createElement(
						wp.components.SelectControl, {
							label: 'Inclusion',
							options: [
								{label: 'Include', value: 'include'},
								{label: 'Exclude', value: 'exclude'},
							],
							value: props.attributes.query.include_inclusion || '',
							onChange: (value) => props.setAttributes({query: {...props.attributes.query, include_negation: value}}),
						}
					), */
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Attribute',
						options: [
							{label: 'None', value: ''},
							{label: 'Title', value: 'title'},
							{label: 'Content', value: 'content'},
							{label: 'Excerpt', value: 'excerpt'},
							{label: 'Slug', value: 'slug'},
							{label: 'Author', value: 'author'},
							{label: 'Date', value: 'date'},
						],
						value: props.attributes.query.include_attribute || '',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, include_attribute: value}}),
					}),
					wp.element.createElement(
						wp.components.SelectControl, {
							label: 'Negation',
							options: [
								{label: 'Is', value: 'is'},
								{label: 'Is Not', value: 'not'},
							],
							value: props.attributes.query.include_negation || '',
							onChange: (value) => props.setAttributes({query: {...props.attributes.query, include_negation: value}}),
						}
					),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Comparator',
						options: [
							{label: 'Equal to', value: 'equals'},
							{label: 'Containing', value: 'contains'},
							{label: 'Starting With', value: 'starts'},
							{label: 'Ending With', value: 'ends'},
							{label: 'Empty', value: 'empty'},
							{label: 'Less Than', value: 'less'},
							{label: 'Greater Than', value: 'greater'},
						],
						value: props.attributes.query.include_comparator || 'equals',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, include_comparator: value}}),
					}),
					wp.element.createElement(wp.components.TextControl, {
						label: 'Value',
						value: props.attributes.query.include_value || '',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, include_value: value}}),
					}),
				]),

				// Exclusions for certain posts

				wp.element.createElement(wp.components.PanelBody, {title: 'Exclude', initialOpen: false}, [
					wp.element.createElement(wp.components.ToggleControl, {
						label: 'Current Post',
						checked: props.attributes.query.exclude_current !== false,
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, exclude_current: value}}),
					}),
				]),

				// Date Range Restrictions

				wp.element.createElement(wp.components.PanelBody, {title: 'Date Range', initialOpen: false}, [
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Date Unit',
						options: [
							{label: 'None', value: ''},
							{label: 'Days', value: 'day'},
							{label: 'Weeks', value: 'week'},
							{label: 'Months', value: 'month'},
							{label: 'Years', value: 'year'},
						],
						value: props.attributes.query.date_unit || 'month',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, date_unit: value}}),
					}),
					wp.element.createElement(wp.components.RangeControl, {
						label: 'Date Range',
						min: 1,
						max: 12,
						value: props.attributes.query.date_range || 6,
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, date_range: value}}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Date Direction',
						options: [
							{label: 'Within', value: 'within'},
							{label: 'Before', value: 'before'},
							{label: 'After', value: 'after'},
						],
						value: props.attributes.query.date_direction || 'within',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, date_direction: value}}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Reference Date',
						options: [
							{label: 'Current Date', value: 'current'},
							{label: "This Post's Published Date", value: 'post'},
							{label: "This Post's Modified Date", value: 'modified'},
						],
						value: props.attributes.query.date_relative || 'post',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, date_relative: value}}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Posts Date to Compare with',
						options: [
							{label: 'Published Date', value: 'post_date'},
							{label: 'Modified Date', value: 'post_modified'},
						],
						value: props.attributes.query.date_posts || 'post_date',
						onChange: (value) => props.setAttributes({query: {...props.attributes.query, date_posts: value}}),
					}),
				]),

				// Ordering of Posts

				wp.element.createElement(wp.components.PanelBody, {title: 'Order', initialOpen: false}, [
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Order Posts By',
						// default: 'date',
						options: [
							{label: 'Menu Order', value: 'menu_order'},
							{label: 'Title', value: 'title'},
							{label: 'Date', value: 'date'},
							{label: 'Modified', value: 'modified'},
							{label: 'Author', value: 'author'},
							// {label: 'Relevance', value: 'relevance'},
							{label: 'Random', value: 'rand'},
							{label: 'Comment Count', value: 'comment_count'},
							{label: 'Matching Tags', value: 'tags'},
							{label: 'Views', value: 'views'},
							{label: 'Title Length', value: 'title_length'},
							{label: 'Excerpt Length', value: 'excerpt_length'},
							{label: 'Content Length', value: 'content_length'},
						],
						value: props.attributes.query.orderBy || 'date',
						onChange: (value) => setQuery({orderBy: value}),
					}),
					wp.element.createElement(wp.components.SelectControl, {
						label: 'Order Direction',
						options: [
							{label: 'Ascending', value: 'asc'},
							{label: 'Descending', value: 'desc'},
						],
						value: props.attributes.query.order || 'desc',
						onChange: (value) => setQuery({order: value}),
					}),
				]),
			]),
		]);
	};


	// Export the customQueryControls function
	// module.exports = customQueryControls;
	// export default customQueryControls;

	wp.hooks.addFilter('editor.BlockEdit', 'core/query', customQueryControls);

})();
