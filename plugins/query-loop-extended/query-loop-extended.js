(() => {

	const namespace = 'honeychurch/query-loop-extended';
	const { __ } = wp.i18n;
	const customQueryKeys = ['filter_groups', 'order_rules'];

	wp.hooks.addFilter(
		'blocks.registerBlockType',
		'query-loop-extended/attributes',
		(settings, name) => {
			if (name !== 'core/query') {
				return settings;
			}
			return {
				...settings,
				attributes: {
					...settings.attributes,
					qleEnabled: {
						type: 'boolean',
						default: false,
					},
				},
			};
		}
	);

	wp.blocks.registerBlockVariation('core/query', {
		name: namespace,
		title: __( 'Query Loop Extended', 'query-loop-extended' ),
		description: __( 'A Query Loop block with extended features for filtering and sorting posts.', 'query-loop-extended' ),
		isActive: ['namespace'],
		scope: ['inserter'],
		icon: 'share-alt',
		innerBlocks: [
			[
				'core/post-template',
				{},
				[['core/group', {}, [['core/post-title'], ['core/post-excerpt']]]],
			],
		],
		attributes: {
			namespace,
			qleEnabled: true,
			query: {
				perPage: 3,
				pages: 0,
				offset: 0,
				order: 'desc',
				orderBy: 'date',
				author: '',
				search: '',
				exclude: [],
				sticky: '',
				inherit: false,
				order_rules: [],
				filter_groups: [],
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
		if (props.name !== 'core/query') return wp.element.createElement(BlockEdit, {key: "edit", ...props});
		const isEnabled = props.attributes.namespace === namespace || props.attributes.qleEnabled === true;
		const blockQuery = props.attributes.query || {};
		const disableQle = () => {
			const nextQuery = {...(props.attributes.query || {})};
			customQueryKeys.forEach((key) => delete nextQuery[key]);
			props.setAttributes({
				qleEnabled: false,
				namespace: props.attributes.namespace === namespace ? undefined : props.attributes.namespace,
				query: nextQuery,
			});
		};
		const enableQle = () => {
			const nextQuery = {...(props.attributes.query || {})};
			customQueryKeys.forEach((key) => {
				if (!Array.isArray(nextQuery[key])) {
					nextQuery[key] = [];
				}
			});
			props.setAttributes({
				qleEnabled: true,
				query: nextQuery,
			});
		};
		if (!isEnabled) {
			return wp.element.createElement(wp.element.Fragment, {}, [
				wp.element.createElement(BlockEdit, {key: "edit", ...props}),
				wp.element.createElement(wp.blockEditor.InspectorControls, {key: "qle-toggle-panel"}, [
					wp.element.createElement(wp.components.PanelBody, {title: __( 'Query Loop Extended', 'query-loop-extended' ), initialOpen: false}, [
						wp.element.createElement(wp.components.ToggleControl, {
							label: __( 'Enable Query Loop Extended', 'query-loop-extended' ),
							checked: false,
							onChange: (value) => value ? enableQle() : disableQle(),
							help: __( 'Enable advanced filtering and sorting controls on this Query Loop block.', 'query-loop-extended' ),
						}),
					]),
				]),
			]);
		}
		const editorStore = wp.data && wp.data.select ? wp.data.select('core/editor') : null;
		const currentPostId = editorStore && editorStore.getCurrentPostId ? editorStore.getCurrentPostId() : null;
		const validOrderBys = ['menu_order', 'title', 'date', 'modified', 'author', 'rand', 'comment_count', 'tags', 'views', 'title_length', 'content_length'];
		const authorUsers = wp.data && wp.data.useSelect
			? wp.data.useSelect((select) => {
				const coreStore = select('core');
				const users = coreStore && coreStore.getUsers ? coreStore.getUsers({who: 'authors', per_page: -1}) : [];
				return Array.isArray(users) ? users : [];
			}, [])
			: [];
		const authorOptions = [{label: __( 'Any Author', 'query-loop-extended' ), value: ''}].concat(
			authorUsers
				.slice()
				.sort((a, b) => String(a?.name || '').localeCompare(String(b?.name || '')))
				.map((user) => ({label: user.name || __( 'User', 'query-loop-extended' ) + ` ${user.id}`, value: String(user.id)}))
		);
		const deriveQueryFromRules = (sourceQuery) => {
			const nextQuery = {...sourceQuery};
			const filterGroups = (Array.isArray(nextQuery.filter_groups) ? nextQuery.filter_groups : [])
				.filter((group) => group && typeof group === 'object')
				.map((group) => ({
					relation: 'AND',
					rules: Array.isArray(group.rules) ? group.rules.filter((rule) => rule && typeof rule === 'object') : [],
				}))
				.filter((group) => group.rules.length);
			nextQuery.filter_groups = filterGroups;
			const normalizedOrderRules = (Array.isArray(nextQuery.order_rules) ? nextQuery.order_rules : [])
				.filter((rule) => rule)
				.map((rule) => ({by: rule.by || '', dir: (rule.dir || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'}));
			nextQuery.order_rules = normalizedOrderRules;
			const firstValidOrderRule = normalizedOrderRules.find((rule) => validOrderBys.includes(rule.by));
			if (firstValidOrderRule) {
				nextQuery.orderBy = firstValidOrderRule.by;
				nextQuery.order = firstValidOrderRule.dir;
			}

			return nextQuery;
		};

		const setQuery = (patch) => {
			props.setAttributes({query: deriveQueryFromRules({...props.attributes.query, ...patch})});
		};

		let hydratedQuery = {...blockQuery};
		if (currentPostId && hydratedQuery.post_id !== currentPostId) {
			hydratedQuery.post_id = currentPostId;
		}
		const normalizedQuery = deriveQueryFromRules(hydratedQuery);
		if (JSON.stringify(normalizedQuery) !== JSON.stringify(blockQuery)) {
			props.setAttributes({query: normalizedQuery});
		}

		const filterGroups = Array.isArray(blockQuery.filter_groups) ? blockQuery.filter_groups : [];
		const orderRules = Array.isArray(blockQuery.order_rules) ? blockQuery.order_rules : [];
		const addFilterGroup = () => {
			setQuery({filter_groups: [...filterGroups, {relation: 'AND', rules: [{type: ''}]}]});
		};
		const removeFilterGroup = (groupIndex) => {
			setQuery({filter_groups: filterGroups.filter((_, index) => index !== groupIndex)});
		};
		const addFilterRule = (groupIndex) => {
			const nextGroups = filterGroups.map((group, index) => (index === groupIndex ? {...group, rules: [...(Array.isArray(group.rules) ? group.rules : []), {type: ''}]} : group));
			setQuery({filter_groups: nextGroups});
		};
		const updateFilterRule = (groupIndex, ruleIndex, patch) => {
			const nextGroups = filterGroups.map((group, index) => {
				if (index !== groupIndex) return group;
				const rules = Array.isArray(group.rules) ? group.rules : [];
				return {
					...group,
					rules: rules.map((rule, i) => (i === ruleIndex ? {...rule, ...patch} : rule)),
				};
			});
			setQuery({filter_groups: nextGroups});
		};
		const removeFilterRule = (groupIndex, ruleIndex) => {
			const nextGroups = filterGroups.map((group, index) => {
				if (index !== groupIndex) return group;
				const rules = Array.isArray(group.rules) ? group.rules : [];
				return {
					...group,
					rules: rules.filter((_, i) => i !== ruleIndex),
				};
			});
			setQuery({filter_groups: nextGroups});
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
				wp.element.createElement(wp.components.PanelBody, {title: __( 'Query Loop Extended', 'query-loop-extended' ), initialOpen: false}, [
					wp.element.createElement(wp.components.ToggleControl, {
						label: __( 'Enable Query Loop Extended', 'query-loop-extended' ),
						checked: true,
						onChange: (value) => value ? enableQle() : disableQle(),
					}),
					wp.element.createElement('h3', {style: {marginTop: '16px', marginBottom: '8px'}}, __( 'Filters', 'query-loop-extended' )),
					wp.element.createElement(wp.components.Button, {
						variant: 'secondary',
						onClick: addFilterGroup,
						style: {marginBottom: '10px'},
					}, __( 'Add Filter Group', 'query-loop-extended' )),
					(filterGroups.length ? null : wp.element.createElement(wp.components.Notice, {status: 'info', isDismissible: false}, __( 'Add a filter group to start building conditions.', 'query-loop-extended' ))),
					...filterGroups.map((group, groupIndex) => wp.element.createElement('div', {key: `filter-group-${groupIndex}`, style: {border: '1px solid #c3c4c7', padding: '10px', marginBottom: '10px', background: '#fff'}}, [
						wp.element.createElement('div', {style: {display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px'}}, [
							wp.element.createElement('strong', {}, `${__( 'Group', 'query-loop-extended' )} ${groupIndex + 1}`),
							wp.element.createElement(wp.components.Button, {
								variant: 'secondary',
								isDestructive: true,
								onClick: () => removeFilterGroup(groupIndex),
							}, __( 'Remove Group', 'query-loop-extended' )),
						]),
						wp.element.createElement(wp.components.Button, {
							variant: 'secondary',
							onClick: () => addFilterRule(groupIndex),
							style: {marginBottom: '8px'},
						}, __( 'Add Filter', 'query-loop-extended' )),
						...(Array.isArray(group.rules) ? group.rules : []).map((rule, ruleIndex) => wp.element.createElement('div', {key: `filter-rule-${groupIndex}-${ruleIndex}`, style: {border: '1px solid #ddd', padding: '8px', marginBottom: '8px'}}, [
						wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Filter Type', 'query-loop-extended' ),
							value: rule.type || '',
							options: [
								{label: __( 'Select filter…', 'query-loop-extended' ), value: ''},
								{label: __( 'Relationship', 'query-loop-extended' ), value: 'relationship'},
								{label: __( 'Match', 'query-loop-extended' ), value: 'match'},
								{label: __( 'Author', 'query-loop-extended' ), value: 'author'},
								{label: __( 'Keyword', 'query-loop-extended' ), value: 'keyword'},
								{label: __( 'Sticky', 'query-loop-extended' ), value: 'sticky'},
								{label: __( 'Pod Relationship', 'query-loop-extended' ), value: 'pod_relationship'},
								{label: __( 'Current', 'query-loop-extended' ), value: 'exclude_current'},
								{label: __( 'Date Range', 'query-loop-extended' ), value: 'date'},
								{label: __( 'Meta', 'query-loop-extended' ), value: 'meta'},
								{label: __( 'Length', 'query-loop-extended' ), value: 'length'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {type: value}),
						}),
						(rule.type === 'relationship' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Intent', 'query-loop-extended' ),
							value: rule.relationship_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: __( 'Include only', 'query-loop-extended' ), value: 'include'},
								{label: __( 'Exclude', 'query-loop-extended' ), value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {relationship_intent: value}),
						}) : null),
						(rule.type === 'relationship' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Posts that Are', 'query-loop-extended' ),
							value: rule.relationship || '',
							options: [
								{label: __( 'None', 'query-loop-extended' ), value: ''},
								{label: __( 'Siblings', 'query-loop-extended' ), value: 'siblings'},
								{label: __( 'Children', 'query-loop-extended' ), value: 'children'},
								{label: __( 'Parents', 'query-loop-extended' ), value: 'parent'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {relationship: value}),
						}) : null),
						(rule.type === 'match' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Match By', 'query-loop-extended' ),
								value: rule.match || 'author',
								options: [
									{label: __( 'Author', 'query-loop-extended' ), value: 'author'},
									{label: __( 'Categories', 'query-loop-extended' ), value: 'category'},
									{label: __( 'Tags', 'query-loop-extended' ), value: 'tag'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {match: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Match Intent', 'query-loop-extended' ),
								value: rule.match_intent || 'same',
								options: [
									{label: __( 'Same', 'query-loop-extended' ), value: 'same'},
									{label: __( 'Different', 'query-loop-extended' ), value: 'different'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {match_intent: value}),
							}),
							((rule.match === 'category' || rule.match === 'tag') ? wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Match Mode', 'query-loop-extended' ),
								value: rule.match_mode || 'any',
								options: [
									{label: __( 'Any', 'query-loop-extended' ), value: 'any'},
									{label: __( 'All', 'query-loop-extended' ), value: 'all'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {match_mode: value}),
							}) : null),
						]) : null),
						(rule.type === 'author' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Intent', 'query-loop-extended' ),
							value: rule.author_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: __( 'Include only', 'query-loop-extended' ), value: 'include'},
								{label: __( 'Exclude', 'query-loop-extended' ), value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {author_intent: value}),
						}) : null),
						(rule.type === 'author' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Author', 'query-loop-extended' ),
							value: rule.author || '',
							options: authorOptions,
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {author: value}),
						}) : null),
						(rule.type === 'keyword' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Intent', 'query-loop-extended' ),
							value: rule.keyword_intent === 'exclude' ? 'exclude' : 'include',
							options: [
								{label: __( 'Include only', 'query-loop-extended' ), value: 'include'},
								{label: __( 'Exclude', 'query-loop-extended' ), value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {keyword_intent: value}),
						}) : null),
						(rule.type === 'keyword' ? wp.element.createElement(wp.components.TextControl, {
							label: __( 'Keyword', 'query-loop-extended' ),
							value: rule.search || '',
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {search: value}),
						}) : null),
						(rule.type === 'sticky' ? wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Sticky Posts', 'query-loop-extended' ),
							value: rule.sticky_mode === 'exclude' ? 'exclude' : 'only',
							options: [
								{label: __( 'Only Sticky', 'query-loop-extended' ), value: 'only'},
								{label: __( 'Exclude Sticky', 'query-loop-extended' ), value: 'exclude'},
							],
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {sticky_mode: value}),
						}) : null),
						(rule.type === 'pod_relationship' ? wp.element.createElement(wp.components.TextControl, {
							label: __( 'Pod Relationship Field', 'query-loop-extended' ),
							value: rule.pod_relationship || '',
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {pod_relationship: value}),
						}) : null),
						(rule.type === 'exclude_current' ? wp.element.createElement(wp.components.ToggleControl, {
							label: __( 'Exclude current post', 'query-loop-extended' ),
							checked: rule.exclude_current !== false,
							onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {exclude_current: value}),
						}) : null),
						(rule.type === 'date' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Date Unit', 'query-loop-extended' ),
								value: rule.date_unit || '',
								options: [
									{label: __( 'None', 'query-loop-extended' ), value: ''},
									{label: __( 'Days', 'query-loop-extended' ), value: 'day'},
									{label: __( 'Weeks', 'query-loop-extended' ), value: 'week'},
									{label: __( 'Months', 'query-loop-extended' ), value: 'month'},
									{label: __( 'Years', 'query-loop-extended' ), value: 'year'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {date_unit: value}),
							}),
							wp.element.createElement(wp.components.RangeControl, {
								label: __( 'Date Range', 'query-loop-extended' ),
								min: 1,
								max: 24,
								value: Number(rule.date_range || 1),
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {date_range: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Direction', 'query-loop-extended' ),
								value: rule.date_direction || 'within',
								options: [
									{label: __( 'Within', 'query-loop-extended' ), value: 'within'},
									{label: __( 'Before', 'query-loop-extended' ), value: 'before'},
									{label: __( 'After', 'query-loop-extended' ), value: 'after'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {date_direction: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Reference Date', 'query-loop-extended' ),
								value: rule.date_relative || 'post',
								options: [
									{label: __( 'Current Date', 'query-loop-extended' ), value: 'current'},
									{label: __( "This Post's Published Date", 'query-loop-extended' ), value: 'post'},
									{label: __( "This Post's Modified Date", 'query-loop-extended' ), value: 'modified'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {date_relative: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Compare Against', 'query-loop-extended' ),
								value: rule.date_posts || 'post_date',
								options: [
									{label: __( 'Published Date', 'query-loop-extended' ), value: 'post_date'},
									{label: __( 'Modified Date', 'query-loop-extended' ), value: 'post_modified'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {date_posts: value}),
							}),
						]) : null),
						(rule.type === 'meta' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.TextControl, {
								label: __( 'Meta Key', 'query-loop-extended' ),
								value: rule.key || '',
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {key: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Comparator', 'query-loop-extended' ),
								value: rule.compare || '=',
								options: [
									{label: __( 'Equal (=)', 'query-loop-extended' ), value: '='},
									{label: __( 'Not Equal (!=)', 'query-loop-extended' ), value: '!='},
									{label: __( 'Greater Than (>)', 'query-loop-extended' ), value: '>'},
									{label: __( 'Greater or Equal (>=)', 'query-loop-extended' ), value: '>='},
									{label: __( 'Less Than (<)', 'query-loop-extended' ), value: '<'},
									{label: __( 'Less or Equal (<=)', 'query-loop-extended' ), value: '<='},
									{label: __( 'Contains (LIKE)', 'query-loop-extended' ), value: 'LIKE'},
									{label: __( 'Does Not Contain (NOT LIKE)', 'query-loop-extended' ), value: 'NOT LIKE'},
									{label: __( 'Exists', 'query-loop-extended' ), value: 'EXISTS'},
									{label: __( 'Does Not Exist', 'query-loop-extended' ), value: 'NOT EXISTS'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {compare: value}),
							}),
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Type', 'query-loop-extended' ),
								value: rule.meta_type || 'CHAR',
								options: [
									{label: __( 'Text', 'query-loop-extended' ), value: 'CHAR'},
									{label: __( 'Number', 'query-loop-extended' ), value: 'NUMERIC'},
									{label: __( 'Date', 'query-loop-extended' ), value: 'DATE'},
									{label: __( 'Date Time', 'query-loop-extended' ), value: 'DATETIME'},
									{label: __( 'Time', 'query-loop-extended' ), value: 'TIME'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {meta_type: value}),
							}),
							((rule.compare === 'EXISTS' || rule.compare === 'NOT EXISTS') ? null : wp.element.createElement(wp.components.TextControl, {
								label: __( 'Value', 'query-loop-extended' ),
								value: rule.value || '',
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {value}),
							})),
						]) : null),
						(rule.type === 'length' ? wp.element.createElement(wp.element.Fragment, {}, [
							wp.element.createElement(wp.components.SelectControl, {
								label: __( 'Field', 'query-loop-extended' ),
								value: rule.field || 'title',
								options: [
									{label: __( 'Title', 'query-loop-extended' ), value: 'title'},
									{label: __( 'Excerpt', 'query-loop-extended' ), value: 'excerpt'},
									{label: __( 'Content', 'query-loop-extended' ), value: 'content'},
								],
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {field: value}),
							}),
							wp.element.createElement(wp.components.TextControl, {
								label: __( 'Min Length', 'query-loop-extended' ),
								value: rule.min ?? '',
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {min: value}),
							}),
							wp.element.createElement(wp.components.TextControl, {
								label: __( 'Max Length', 'query-loop-extended' ),
								value: rule.max ?? '',
								onChange: (value) => updateFilterRule(groupIndex, ruleIndex, {max: value}),
							}),
						]) : null),
						wp.element.createElement(wp.components.Button, {
							variant: 'secondary',
							isDestructive: true,
							onClick: () => removeFilterRule(groupIndex, ruleIndex),
						}, __( 'Remove Filter', 'query-loop-extended' )),
						])),
					])),
					wp.element.createElement('h3', {style: {marginTop: '16px', marginBottom: '8px'}}, __( 'Sort', 'query-loop-extended' )),
					wp.element.createElement(wp.components.Button, {
						variant: 'secondary',
						onClick: () => setQuery({order_rules: [...orderRules, {by: '', dir: 'desc'}]}),
						style: {marginBottom: '10px'},
					}, __( 'Add Sort', 'query-loop-extended' )),
					(orderRules.length ? null : wp.element.createElement(wp.components.Notice, {status: 'info', isDismissible: false}, __( 'Add a sort rule to start ordering results.', 'query-loop-extended' ))),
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
						wp.element.createElement(wp.components.SelectControl, {
							label: index === 0 ? __( 'Sort by', 'query-loop-extended' ) : __( 'Then by', 'query-loop-extended' ),
							value: rule.by || '',
							options: [
								{label: __( 'Select sort…', 'query-loop-extended' ), value: ''},
								{label: __( 'Menu Order', 'query-loop-extended' ), value: 'menu_order'},
								{label: __( 'Title', 'query-loop-extended' ), value: 'title'},
								{label: __( 'Date', 'query-loop-extended' ), value: 'date'},
								{label: __( 'Modified', 'query-loop-extended' ), value: 'modified'},
								{label: __( 'Author', 'query-loop-extended' ), value: 'author'},
								{label: __( 'Random', 'query-loop-extended' ), value: 'rand'},
								{label: __( 'Comment Count', 'query-loop-extended' ), value: 'comment_count'},
								{label: __( 'Matching Tags', 'query-loop-extended' ), value: 'tags'},
								{label: __( 'Views', 'query-loop-extended' ), value: 'views'},
								{label: __( 'Title Length', 'query-loop-extended' ), value: 'title_length'},
								{label: __( 'Content Length', 'query-loop-extended' ), value: 'content_length'},
							],
							onChange: (value) => updateOrderRule(index, {by: value}),
						}),
						wp.element.createElement('div', {style: {display: 'flex', gap: '8px', marginBottom: '8px'}}, [
							wp.element.createElement(wp.components.Button, {
								variant: 'secondary',
								disabled: index === 0,
								onClick: () => moveOrderRule(index, index - 1),
							}, __( 'Move Up', 'query-loop-extended' )),
							wp.element.createElement(wp.components.Button, {
								variant: 'secondary',
								disabled: index === orderRules.length - 1,
								onClick: () => moveOrderRule(index, index + 1),
							}, __( 'Move Down', 'query-loop-extended' )),
						]),
						wp.element.createElement(wp.components.SelectControl, {
							label: __( 'Direction', 'query-loop-extended' ),
							value: rule.dir || 'desc',
							options: [
								{label: __( 'Ascending', 'query-loop-extended' ), value: 'asc'},
								{label: __( 'Descending', 'query-loop-extended' ), value: 'desc'},
							],
							onChange: (value) => updateOrderRule(index, {dir: value}),
						}),
						wp.element.createElement(wp.components.Button, {
							variant: 'secondary',
							isDestructive: true,
							onClick: () => setQuery({order_rules: orderRules.filter((_, i) => i !== index)}),
						}, __( 'Remove Sort', 'query-loop-extended' )),
					])),
				]),
			]),
		]);
	};


	wp.hooks.addFilter('editor.BlockEdit', 'query-loop-extended/editor-controls', customQueryControls);

})();
