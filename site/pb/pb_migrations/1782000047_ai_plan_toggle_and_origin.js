/// <reference path="../pb_data/types.d.ts" />
/**
 * - `subscriptions.aiDisabled`: turns AI off for a plan (default false, so AI stays on).
 * - `ai_usage.byOrigin`: `{ [pluginKey]: { requests, credits } }`, which plugin spent the credits.
 */
migrate(
	(app) => {
		const subscriptions = app.findCollectionByNameOrId('pbc_7929103850');
		subscriptions.fields.add(
			new Field({
				hidden: false,
				id: 'bool8929103873',
				name: 'aiDisabled',
				presentable: false,
				required: false,
				system: false,
				type: 'bool'
			})
		);
		app.save(subscriptions);

		const usage = app.findCollectionByNameOrId('pbc_9120400000');
		usage.fields.add(
			new Field({
				hidden: false,
				id: 'json9120400010',
				maxSize: 0,
				name: 'byOrigin',
				presentable: false,
				required: false,
				system: false,
				type: 'json'
			})
		);
		return app.save(usage);
	},
	(app) => {
		const subscriptions = app.findCollectionByNameOrId('pbc_7929103850');
		subscriptions.fields.removeById('bool8929103873');
		app.save(subscriptions);

		const usage = app.findCollectionByNameOrId('pbc_9120400000');
		usage.fields.removeById('json9120400010');
		return app.save(usage);
	}
);
