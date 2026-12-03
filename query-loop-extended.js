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
				relationship_intent: 'include',
				match: '',
				match_mode: 'any',
				match_intent: 'same',
				author_intent: 'include',
				sticky_mode: '',
				keyword_intent: 'include',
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
				exclude_current: false,
				date_unit: '',
				date_range: 1,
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
			'exclude',
			'perPage',
			'pages',
			'offset',
			'sort',
		],
	});

	const customQueryControls = (BlockEdit) => (props) => {
		if (props.attributes.namespace !== namespace) return wp.element.createElement(BlockEdit, {key: "edit", ...props});
		const editorStore = wp.data && wp.data.select ? wp.data.select('core/editor') : null;
		const currentPostId = editorStore && editorStore.getCurrentPostId ? editorStore.getCurrentPostId() : null;
		const currentQuery = props.attributes.query || {};
		const validOrderBys = ['menu_order', 'title', 'date', 'modified', 'author', 'rand', 'comment_count', 'tags', 'views', 'title_length', 'content_length'];
		const authorUsers = wp.data && wp.data.useSelect
			? wp.data.useSelect((select) => {
				const coreStore = select('core');
				const users = coreStore && coreStore.getUsers ? coreStore.getUsers({who: 'authors', per_page: -1}) : [];
				return Array.isArray(users) ? users : [];
			}, [])
			: [];
		const authorOptions = [{label: 'Any Author', value: ''}].concat(
			authorUsers
				.slice()
				.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || '')))
				.map((user) => ({label: user.name || `User ${user.id}`, value: String(user.id)}))
		);

		const deriveQueryFromRules = (query) => {
			const nextQuery = {...query};
			const filterRules = Array.isArray(nextQuery.filter_rules) ? nextQuery.filter_rules : [];
			const orderRules = Array.isArray(nextQuery.order_rules) ? nextQuery.order_rules : [];

			nextQuery.relationship = '';
			nextQuery.relationship_intent = 'include';
			nextQuery.match = '';
			nextQuery.match_mode = 'any';
			nextQuery.match_intent = 'same';
			nextQuery.author = '';
			nextQuery.author_intent = 'include';
			nextQuery.search = '';
			nextQuery.keyword_intent = 'include';
			nextQuery.sticky_mode = '';
			nextQuery.pod_relationship = '';
			nextQuery.exclude_current = false;
			nextQuery.date_unit = '';
			nextQuery.date_range = 1;
			nextQuery.date_direction = 'within';
			nextQuery.date_relative = 'post';
			nextQuery.date_posts = 'post_date';
			nextQuery.meta_filters_relation = 'AND';
			nextQuery.meta_filters = [];
			nextQuery.length_filters_relation = 'AND';
			nextQuery.length_filters = [];

			for (const rule of filterRules) {
				if (!rule || !rule.type) continue;
				if (rule.type === 'relationship') {
					nextQuery.relationship = rule.relationship || '';
					nextQuery.relationship_intent = rule.relationship_intent === 'exclude' ? 'exclude' : 'include';
				} else if (rule.type === 'match') {
					nextQuery.match = rule.match || '';
					nextQuery.match_mode = rule.match_mode || 'any';
					nextQuery.match_intent = rule.match_intent || 'same';
				} else if (rule.type === 'author') {
					nextQuery.author = rule.author || '';
					nextQuery.author_intent = rule.author_intent === 'exclude' ? 'exclude' : 'include';
				} else if (rule.type === 'keyword') {
					nextQuery.search = rule.search || '';
					nextQuery.keyword_intent = rule.keyword_intent === 'exclude' ? 'exclude' : 'include';
				} else if (rule.type === 'sticky') {
					nextQuery.sticky_mode = rule.sticky_mode || '';
				} else if (rule.type === 'pod_relationship') {
					nextQuery.pod_relationship = rule.pod_relationship || '';
				} else if (rule.type === 'exclude_current') {
					nextQuery.exclude_current = !!rule.exclude_current;
				} else if (rule.type === 'date') {
					nextQuery.date_unit = rule.date_unit || '';
					nextQuery.date_range = Number(rule.date_range || 1);
					nextQuery.date_direction = rule.date_direction || 'within';
					nextQuery.date_relative = rule.date_relative || 'post';
					nextQuery.date_posts = rule.date_posts || 'post_date';
				} else if (rule.type === 'meta') {
					nextQuery.meta_filters.push({
						key: rule.key || '',
						compare: rule.compare || '=',
						type: rule.meta_type || 'CHAR',
						value: rule.value || '',
					});
				} else if (rule.type === 'length') {
					nextQuery.length_filters.push({
						field: rule.field || 'title',
						min: rule.min ?? '',
						max: rule.max ?? '',
					});
				}
			}

			const normalizedOrderRules = orderRules
				.filter((rule) => rule)
				.map((rule) => ({by: rule.by || '', dir: (rule.dir || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'}));
			nextQuery.order_rules = normalizedOrderRules;
			const firstValidOrderRule = normalizedOrderRules.find((rule) => validOrderBys.includes(rule.by));
			if (firstValidOrderRule) {
				nextQuery.orderBy = firstValidOrderRule.by;
				nextQuery.order = firstValidOrderRule.dir;
			}

			nextQuery.meta_filter_key = nextQuery.meta_filters[0]?.key || '';
			nextQuery.meta_filter_compare = nextQuery.meta_filters[0]?.compare || '=';
			nextQuery.meta_filter_type = nextQuery.meta_filters[0]?.type || 'CHAR';
			nextQuery.meta_filter_value = nextQuery.meta_filters[0]?.value || '';
			nextQuery.length_field = nextQuery.length_filters[0]?.field || '';
			nextQuery.length_min = nextQuery.length_filters[0]?.min ?? '';
			nextQuery.length_max = nextQuery.length_filters[0]?.max ?? '';

			return nextQuery;
		};

		const bootstrapRules = (query) => {
			if (Array.isArray(query.filter_rules) && query.filter_rules.length) return query;
			const seededFilters = [];
			if (query.relationship) seededFilters.push({type: 'relationship', relationship: query.relationship, relationship_intent: query.relationship_intent === 'exclude' ? 'exclude' : 'include'});
			if (query.match) seededFilters.push({type: 'match', match: query.match, match_mode: query.match_mode || 'any', match_intent: query.match_intent || 'same'});
			if (query.author) seededFilters.push({type: 'author', author: query.author, author_intent: query.author_intent === 'exclude' ? 'exclude' : 'include'});
			if (query.search) seededFilters.push({type: 'keyword', search: query.search, keyword_intent: query.keyword_intent === 'exclude' ? 'exclude' : 'include'});
			if (query.sticky_mode) seededFilters.push({type: 'sticky', sticky_mode: query.sticky_mode});
			if (query.pod_relationship) seededFilters.push({type: 'pod_relationship', pod_relationship: query.pod_relationship});
			if (query.exclude_current) seededFilters.push({type: 'exclude_current', exclude_current: true});
			if (query.date_unit) seededFilters.push({type: 'date', date_unit: query.date_unit, date_range: query.date_range || 1, date_direction: query.date_direction || 'within', date_relative: query.date_relative || 'post', date_posts: query.date_posts || 'post_date'});
			if (Array.isArray(query.meta_filters) && query.meta_filters.length) {
				for (const meta of query.meta_filters) {
					seededFilters.push({type: 'meta', key: meta.key || '', compare: meta.compare || '=', meta_type: meta.type || 'CHAR', value: meta.value || ''});
				}
			}
			if (Array.isArray(query.length_filters) && query.length_filters.length) {
				for (const length of query.length_filters) {
					seededFilters.push({type: 'length', field: length.field || 'title', min: length.min ?? '', max: length.max ?? ''});
				}
			}
			return {...query, filter_rules: seededFilters};
		};

		const setQuery = (patch) => {
			props.setAttributes({query: deriveQueryFromRules({...props.attributes.query, ...patch})});
		};

		let nextInitial = bootstrapRules(currentQuery);
		if (!Array.isArray(nextInitial.order_rules)) {
			nextInitial.order_rules = nextInitial.orderBy ? [{by: nextInitial.orderBy, dir: nextInitial.order || 'desc'}] : [];
		}
		if (currentPostId && nextInitial.post_id !== currentPostId) {
			nextInitial.post_id = currentPostId;
		}
		const normalizedInitial = deriveQueryFromRules(nextInitial);
		if (JSON.stringify(normalizedInitial) !== JSON.stringify(currentQuery)) {
			props.setAttributes({query: normalizedInitial});
		}

		const query = props.attributes.query || {};
		const filterRules = Array.isArray(query.filter_rules) ? query.filter_rules : [];
		const orderRules = Array.isArray(query.order_rules) ? query.order_rules : [];
		const updateFilterRule = (index, patch) => {
			const nextRules = filterRules.map((rule, i) => (i === index ? {...rule, ...patch} : rule));
			setQuery({filter_rules: nextRules});
		};
		const updateOrderRule = (index, patch) => {
			const nextRules = orderRules.map((rule, i) => (i === index ? {...rule, ...patch} : rule));
			setQuery({order_rules: nextRules});
		};
		const [draggedSortIndex, setDraggedSortIndex] = wp.element.useState(null);
		const moveOrderRule = (fromIndex, toIndex) => {
			if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0 || fromIndex >= orderRules.length || toIndex >= orderRules.length) return;
			const nextRules = [...orderRules];
			const [moved] = nextRules.splice(fromIndex, 1);
			nextRules.splice(toIndex, 0, moved);
			setQuery({order_rules: nextRules});
		};

		return wp.element.createElement(wp.element.Fragment, {}, [
			wp.element.createElement(BlockEdit, {key: "edit", ...props}),
			wp.element.createElement(wp.blockEditor.InspectorControls, {}, [
				wp.element.createElement(wp.components.PanelBody, {title: 'Filters', initialOpen: true}, [
					wp.element.createElement(wp.components.Button, {
						variant: 'secondary',
						onClick: () => setQuery({filter_rules: [...filterRules, {type: ''}]}),
						style: {marginBottom: '10px'},
					}, 'Add Filter'),
					...filterRules.map((rule, index) => wp.element.createElement('div', {key: `filter-rule-${index}`, style: {border: '1px solid #ddd', padding: '8px', marginBottom: '8px'}}, [
						wp.element.createElement(wp.components.SelectControl, {
							label: 'Filter Type',
							value: rule.type || '',
							options: [
								{label: 'Select filter…', value: ''},
								{label: 'Relationship', value: 'relationship'},
								{label: 'Match', value: 'match'},
								{label: 'Author', value: 'author'},
								{label: 'Keyword', value: 'keyword'},
								{label: 'Sticky', value: 'sticky'},
								{label: 'Pod Relationship', value: 'pod_relationship'},
								{label: 'Current', value: 'exclude_current'},
								{label: 'Date Range', value: 'date'},
								{label: 'Meta', value: 'meta'},
								{label: 'Length', value: 'length'},
							],
							onChange: (value) => updateFilterRule(index, {type: value}),
						}),
						(rule.type === 'relationship' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Intent',
							value: rule.relationship_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: 'Include only', value: 'include'},
								{label: 'Exclude', value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(index, {relationship_intent: value}),
						}) : null),
						(rule.type === 'relationship' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Posts that Are',
							value: rule.relationship || '',
							options: [
								{label: 'None', value: ''},
								{label: 'Siblings', value: 'siblings'},
								{label: 'Children', value: 'children'},
								{label: 'Parents', value: 'parent'},
							],
							onChange: (value) => updateFilterRule(index, {relationship: value}),
						}) : null),
						(rule.type === 'match' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Match By',
								value: rule.match || 'author',
								options: [
									{label: 'Author', value: 'author'},
									{label: 'Categories', value: 'category'},
									{label: 'Tags', value: 'tag'},
								],
								onChange: (value) => updateFilterRule(index, {match: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Match Intent',
								value: rule.match_intent || 'same',
								options: [
									{label: 'Same', value: 'same'},
									{label: 'Different', value: 'different'},
								],
								onChange: (value) => updateFilterRule(index, {match_intent: value}),
							}),
							((rule.match === 'category' || rule.match === 'tag') ? wp.element.createElement(wp.components.SelectControl, {
								label: 'Match Mode',
								value: rule.match_mode || 'any',
								options: [
									{label: 'Any', value: 'any'},
									{label: 'All', value: 'all'},
								],
								onChange: (value) => updateFilterRule(index, {match_mode: value}),
							}) : null),
						]) : null),
						(rule.type === 'author' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Intent',
							value: rule.author_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: 'Include only', value: 'include'},
								{label: 'Exclude', value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(index, {author_intent: value}),
						}) : null),
						(rule.type === 'author' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Author',
							value: rule.author || '',
							options: authorOptions,
							onChange: (value) => updateFilterRule(index, {author: value}),
						}) : null),
						(rule.type === 'keyword' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Intent',
							value: rule.keyword_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: 'Include only', value: 'include'},
								{label: 'Exclude', value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(index, {keyword_intent: value}),
						}) : null),
						(rule.type === 'keyword' ? wp.element.createElement(wp.components.TextControl, {
							label: 'Keyword',
							value: rule.search || '',
							onChange: (value) => updateFilterRule(index, {search: value}),
						}) : null),
						(rule.type === 'sticky' ? wp.element.createElement(wp.components.SelectControl, {
							label: 'Sticky Posts',
							value: rule.sticky_mode === 'exclude' ? 'exclude' : 'only',
							options: [
								{label: 'Only Sticky', value: 'only'},
								{label: 'Exclude Sticky', value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(index, {sticky_mode: value}),
						}) : null),
						(rule.type === 'pod_relationship' ? wp.element.createElement(wp.components.TextControl, {
							label: 'Pod Relationship Field',
							value: rule.pod_relationship || '',
							onChange: (value) => updateFilterRule(index, {pod_relationship: value}),
						}) : null),
						(rule.type === 'exclude_current' ? wp.element.createElement(wp.components.ToggleControl, {
							label: 'Exclude',
							checked: rule.exclude_current !== false,
							onChange: (value) => updateFilterRule(index, {exclude_current: value}),
						}) : null),
						(rule.type === 'date' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Date Unit',
								value: rule.date_unit || '',
								options: [
									{label: 'None', value: ''},
									{label: 'Days', value: 'day'},
									{label: 'Weeks', value: 'week'},
									{label: 'Months', value: 'month'},
									{label: 'Years', value: 'year'},
								],
								onChange: (value) => updateFilterRule(index, {date_unit: value}),
							}),
							wp.element.createElement(wp.components.RangeControl, {
								label: 'Date Range',
								min: 1,
								max: 24,
								value: Number(rule.date_range || 1),
								onChange: (value) => updateFilterRule(index, {date_range: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Direction',
								value: rule.date_direction || 'within',
								options: [
									{label: 'Within', value: 'within'},
									{label: 'Before', value: 'before'},
									{label: 'After', value: 'after'},
								],
								onChange: (value) => updateFilterRule(index, {date_direction: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Reference Date',
								value: rule.date_relative || 'post',
								options: [
									{label: 'Current Date', value: 'current'},
									{label: "This Post's Published Date", value: 'post'},
									{label: "This Post's Modified Date", value: 'modified'},
								],
								onChange: (value) => updateFilterRule(index, {date_relative: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Compare Against',
								value: rule.date_posts || 'post_date',
								options: [
									{label: 'Published Date', value: 'post_date'},
									{label: 'Modified Date', value: 'post_modified'},
								],
								onChange: (value) => updateFilterRule(index, {date_posts: value}),
							}),
						]) : null),
						(rule.type === 'meta' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.TextControl, {
								label: 'Meta Key',
								value: rule.key || '',
								onChange: (value) => updateFilterRule(index, {key: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Comparator',
								value: rule.compare || '=',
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
								onChange: (value) => updateFilterRule(index, {compare: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Type',
								value: rule.meta_type || 'CHAR',
								options: [
									{label: 'Text', value: 'CHAR'},
									{label: 'Number', value: 'NUMERIC'},
									{label: 'Date', value: 'DATE'},
									{label: 'Date Time', value: 'DATETIME'},
									{label: 'Time', value: 'TIME'},
								],
								onChange: (value) => updateFilterRule(index, {meta_type: value}),
							}),
							((rule.compare === 'EXISTS' || rule.compare === 'NOT EXISTS') ? null : wp.element.createElement(wp.components.TextControl, {
								label: 'Value',
								value: rule.value || '',
								onChange: (value) => updateFilterRule(index, {value}),
							})),
						]) : null),
						(rule.type === 'length' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: 'Field',
								value: rule.field || 'title',
								options: [
									{label: 'Title', value: 'title'},
									{label: 'Excerpt', value: 'excerpt'},
									{label: 'Content', value: 'content'},
								],
								onChange: (value) => updateFilterRule(index, {field: value}),
							}),
							wp.element.createElement(wp.components.TextControl, {
								label: 'Min Length',
								value: rule.min ?? '',
								onChange: (value) => updateFilterRule(index, {min: value}),
							}),
							wp.element.createElement(wp.components.TextControl, {
								label: 'Max Length',
								value: rule.max ?? '',
								onChange: (value) => updateFilterRule(index, {max: value}),
							}),
						]) : null),
						wp.element.createElement(wp.components.Button, {
							variant: 'secondary',
							isDestructive: true,
							onClick: () => setQuery({filter_rules: filterRules.filter((_, i) => i !== index)}),
						}, 'Remove Filter'),
					])),
				]),

				wp.element.createElement(wp.components.PanelBody, {title: 'Sort', initialOpen: true}, [
					wp.element.createElement(wp.components.Button, {
						variant: 'secondary',
						onClick: () => setQuery({order_rules: [...orderRules, {by: '', dir: 'desc'}]}),
						style: {marginBottom: '10px'},
					}, 'Add Sort'),
					...orderRules.map((rule, index) => wp.element.createElement('div', {
						key: `sort-rule-${index}`,
						style: {border: '1px solid #ddd', padding: '8px', marginBottom: '8px', background: draggedSortIndex === index ? '#f6f7f7' : '#fff'},
						draggable: true,
						onDragStart: () => setDraggedSortIndex(index),
						onDragOver: (event) => event.preventDefault(),
						onDrop: (event) => {
							event.preventDefault();
							if (draggedSortIndex !== null) moveOrderRule(draggedSortIndex, index);
							setDraggedSortIndex(null);
						},
						onDragEnd: () => setDraggedSortIndex(null),
					}, [
						wp.element.createElement('div', {style: {fontWeight: 600, marginBottom: '8px'}}, index === 0 ? 'Sort by' : `Then by (${index + 1})`),
						wp.element.createElement(wp.components.SelectControl, {
							label: index === 0 ? 'Sort by' : 'Then by',
							value: rule.by || '',
							options: [
								{label: 'Select sort…', value: ''},
								{label: 'Menu Order', value: 'menu_order'},
								{label: 'Title', value: 'title'},
								{label: 'Date', value: 'date'},
								{label: 'Modified', value: 'modified'},
								{label: 'Author', value: 'author'},
								{label: 'Random', value: 'rand'},
								{label: 'Comment Count', value: 'comment_count'},
								{label: 'Matching Tags', value: 'tags'},
								{label: 'Views', value: 'views'},
								{label: 'Title Length', value: 'title_length'},
								{label: 'Content Length', value: 'content_length'},
							],
							onChange: (value) => updateOrderRule(index, {by: value}),
						}),
						wp.element.createElement('div', {style: {display: 'flex', gap: '8px', marginBottom: '8px'}}, [
							wp.element.createElement(wp.components.Button, {
								variant: 'secondary',
								disabled: index === 0,
								onClick: () => moveOrderRule(index, index - 1),
							}, 'Move Up'),
							wp.element.createElement(wp.components.Button, {
								variant: 'secondary',
								disabled: index === orderRules.length - 1,
								onClick: () => moveOrderRule(index, index + 1),
							}, 'Move Down'),
						]),
						wp.element.createElement(wp.components.SelectControl, {
							label: 'Direction',
							value: rule.dir || 'desc',
							options: [
								{label: 'Ascending', value: 'asc'},
								{label: 'Descending', value: 'desc'},
							],
							onChange: (value) => updateOrderRule(index, {dir: value}),
						}),
						wp.element.createElement(wp.components.Button, {
							variant: 'secondary',
							isDestructive: true,
							onClick: () => setQuery({order_rules: orderRules.filter((_, i) => i !== index)}),
						}, 'Remove Sort'),
					])),
				]),
			]),
		]);
	};


	// Export the customQueryControls function
	// module.exports = customQueryControls;
	// export default customQueryControls;

	wp.hooks.addFilter('editor.BlockEdit', 'core/query', customQueryControls);

})();
