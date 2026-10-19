/// <reference path="../pb_data/types.d.ts" />
/**
 * Daily AI credits: every AI route spends credits from one budget per user per day.
 * - `ai_usage.credits`: credits spent that day (all features).
 * - `ai_usage.byFeature`: `{ [feature]: { requests, credits, inputTokens, outputTokens } }`.
 * - `subscriptions.aiDailyCredits`: daily budget of the plan; 0/empty uses the server default.
 * Existing rows only counted action generations, which cost 10 credits each.
 */
migrate(
	(app) => {
		const usage = app.findCollectionByNameOrId('pbc_9120400000');

		usage.fields.add(
			new Field({
				hidden: false,
				id: 'number9120400008',
				max: null,
				min: 0,
				name: 'credits',
				onlyInt: true,
				presentable: false,
				required: false,
				system: false,
				type: 'number'
			})
		);
		usage.fields.add(
			new Field({
				hidden: false,
				id: 'json9120400009',
				maxSize: 0,
				name: 'byFeature',
				presentable: false,
				required: false,
				system: false,
				type: 'json'
			})
		);
		app.save(usage);

		const subscriptions = app.findCollectionByNameOrId('pbc_7929103850');
		subscriptions.fields.add(
			new Field({
				hidden: false,
				id: 'number8929103872',
				max: null,
				min: 0,
				name: 'aiDailyCredits',
				onlyInt: true,
				presentable: false,
				required: false,
				system: false,
				type: 'number'
			})
		);
		app.save(subscriptions);

		const rows = app.findAllRecords('ai_usage');
		for (const row of rows) {
			const count = row.getInt('count');
			row.set('credits', count * 10);
			row.set('byFeature', {
				'generate-action': {
					requests: count,
					credits: count * 10,
					inputTokens: row.getInt('inputTokens'),
					outputTokens: row.getInt('outputTokens')
				}
			});
			app.save(row);
		}
	},
	(app) => {
		const usage = app.findCollectionByNameOrId('pbc_9120400000');
		usage.fields.removeById('number9120400008');
		usage.fields.removeById('json9120400009');
		app.save(usage);

		const subscriptions = app.findCollectionByNameOrId('pbc_7929103850');
		subscriptions.fields.removeById('number8929103872');
		return app.save(subscriptions);
	}
);
