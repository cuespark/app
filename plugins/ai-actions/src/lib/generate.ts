import type {
	ConditionGroupNode,
	ConditionNode,
	HandlerFieldInstance,
	HandlerFieldValue,
	PluginAppApi
} from '@cuespark/plugin';

import {
	buildCatalog,
	indexCatalog,
	serializeCatalog,
	type CatalogField,
	type CatalogIndex
} from './catalog';

type DraftRecord = Parameters<PluginAppApi['actions']['openDraft']>[0];
type DraftTrigger = DraftRecord['triggers'][number];
type DraftHandler = DraftRecord['handlers'][number];
/** The editable parts of an action, as `getRecord()` of the action editor returns them. */
type EditableRecord = Pick<DraftRecord, 'name' | 'group' | 'triggers' | 'handlers'>;

const GENERATE_ROUTE = '/api/ai/generate-action';
const IF_HANDLER_ID = 'core:core:utility:if';

type GeneratedField = { key: string; valueJson: string };

type GeneratedHandler = {
	id: string;
	handlerTypeId: string;
	fields: GeneratedField[];
	thenHandlers?: GeneratedHandler[];
	elseHandlers?: GeneratedHandler[];
};

type GeneratedAction = {
	name: string;
	group: string;
	triggers: Array<{ id: string; triggerTypeId: string; conditionsJson: string }>;
	handlers: GeneratedHandler[];
	notes: string[];
};

type GenerateResponse = {
	action: GeneratedAction;
	raw: string;
	remaining: number;
};

export type GenerateResult = {
	record: DraftRecord;
	/** What the AI could not build, plus problems that were dropped from the draft. */
	notes: string[];
	remaining: number;
};

export type EditResult = GenerateResult & {
	/** Triggers and handlers (including If branches) added or removed by the edit. */
	changes: { added: number; removed: number };
};

type Conversion = {
	record: DraftRecord;
	errors: string[];
};

function parseJson(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		// Models sometimes return a bare string instead of a JSON-encoded one.
		return text;
	}
}

function isConditionGroup(value: unknown): value is ConditionGroupNode {
	return (
		value != null &&
		typeof value === 'object' &&
		(value as { kind?: unknown }).kind === 'group' &&
		Array.isArray((value as { children?: unknown }).children)
	);
}

/** Re-ids nested nodes and drops conditions whose key is not allowed. */
function normalizeConditionGroup(
	value: unknown,
	allowed: CatalogField[],
	path: string,
	errors: string[]
): ConditionGroupNode {
	if (!isConditionGroup(value)) {
		errors.push(`${path}: conditions must be a group node {"kind":"group","id":"root","children":[]}.`);
		return { kind: 'group', id: 'root', children: [] };
	}

	const keys = new Set(allowed.map((condition) => condition.key));

	const normalizeChildren = (children: ConditionNode[], depth: number): ConditionNode[] =>
		children.flatMap((child, index): ConditionNode[] => {
			const operator = index === 0 ? undefined : child.operator === 'or' ? 'or' : 'and';

			if (child.kind === 'group') {
				if (depth > 0) {
					errors.push(`${path}: nested groups are only allowed directly under root.`);
					return [];
				}

				return [
					{
						kind: 'group',
						id: crypto.randomUUID(),
						operator,
						children: normalizeChildren(child.children ?? [], depth + 1)
					}
				];
			}

			if (!keys.has(child.key)) {
				errors.push(
					`${path}: unknown condition key "${child.key}". Allowed: ${[...keys].join(', ') || 'none'}.`
				);
				return [];
			}

			return [
				{
					kind: 'condition',
					id: crypto.randomUUID(),
					key: child.key,
					value: child.value,
					negate: child.negate === true,
					operator
				}
			];
		});

	return { kind: 'group', id: 'root', children: normalizeChildren(value.children, 0) };
}

function isEmptyValue(value: unknown): boolean {
	return value == null || (typeof value === 'string' && !value.trim());
}

function convertFields(
	handler: GeneratedHandler,
	fields: CatalogField[],
	path: string,
	errors: string[]
): HandlerFieldInstance[] {
	const byKey = new Map(fields.map((field) => [field.key, field]));
	const instances: HandlerFieldInstance[] = [];

	for (const generated of handler.fields ?? []) {
		const definition = byKey.get(generated.key);

		if (!definition) {
			errors.push(
				`${path}: unknown field key "${generated.key}". Allowed: ${[...byKey.keys()].join(', ') || 'none'}.`
			);
			continue;
		}

		let value = parseJson(generated.valueJson) as HandlerFieldValue;

		if (definition.type === 'condition-group') {
			value = normalizeConditionGroup(value, definition.conditions ?? [], `${path} field "${generated.key}"`, errors);
		}

		if (
			definition.type === 'select' &&
			definition.items &&
			typeof value === 'string' &&
			!definition.items.includes(value)
		) {
			errors.push(
				`${path} field "${generated.key}": "${value}" is not one of ${definition.items.join(', ')}.`
			);
			continue;
		}

		instances.push({ id: crypto.randomUUID(), key: generated.key, value });
	}

	for (const definition of fields) {
		if (!definition.required) {
			continue;
		}

		const instance = instances.find((field) => field.key === definition.key);
		if (isEmptyValue(instance?.value ?? definition.default)) {
			errors.push(`${path}: required field "${definition.key}" is empty.`);
		}
	}

	return instances;
}

function convertHandlers(
	handlers: GeneratedHandler[] | undefined,
	index: CatalogIndex,
	path: string,
	errors: string[],
	idFor: (generatedId: string) => string
): DraftHandler[] {
	return (handlers ?? []).flatMap((handler, position): DraftHandler[] => {
		const handlerPath = `${path}[${position}] (${handler.handlerTypeId})`;
		const definition = index.handlers.get(handler.handlerTypeId);

		if (!definition) {
			errors.push(`${handlerPath}: unknown handlerTypeId. Use an id from the catalog.`);
			return [];
		}

		const stored: DraftHandler = {
			id: idFor(handler.id),
			handlerTypeId: definition.id,
			fields: convertFields(handler, definition.fields, handlerPath, errors)
		};

		const hasBranches = (handler.thenHandlers?.length ?? 0) + (handler.elseHandlers?.length ?? 0) > 0;

		if (definition.id === IF_HANDLER_ID) {
			stored.thenHandlers = convertHandlers(
				handler.thenHandlers,
				index,
				`${handlerPath}.then`,
				errors,
				idFor
			);
			stored.elseHandlers = convertHandlers(
				handler.elseHandlers,
				index,
				`${handlerPath}.else`,
				errors,
				idFor
			);
		} else if (hasBranches) {
			errors.push(`${handlerPath}: only ${IF_HANDLER_ID} may have thenHandlers/elseHandlers.`);
		}

		return [stored];
	});
}

/**
 * Converts model output to a draft record and collects every validation problem.
 * Ids in `keepIds` (the triggers and handlers of an action being edited) are kept, so the
 * editor keeps their state; every other node gets a new id.
 */
function convert(
	action: GeneratedAction,
	index: CatalogIndex,
	keepIds: ReadonlySet<string> = new Set()
): Conversion {
	const errors: string[] = [];
	// Each kept id is used once; a repeated one (a copied handler) gets a new id.
	const claimed = new Set<string>();
	const idFor = (generatedId: string): string => {
		if (keepIds.has(generatedId) && !claimed.has(generatedId)) {
			claimed.add(generatedId);
			return generatedId;
		}
		return crypto.randomUUID();
	};

	const triggers = (action.triggers ?? []).flatMap((trigger, position): DraftTrigger[] => {
		const path = `triggers[${position}] (${trigger.triggerTypeId})`;
		const definition = index.triggers.get(trigger.triggerTypeId);

		if (!definition) {
			errors.push(`${path}: unknown triggerTypeId. Use an id from the catalog.`);
			return [];
		}

		return [
			{
				id: idFor(trigger.id),
				triggerTypeId: definition.id,
				conditions: normalizeConditionGroup(
					parseJson(trigger.conditionsJson || '{}'),
					definition.conditions,
					path,
					errors
				)
			}
		];
	});

	const handlers = convertHandlers(action.handlers, index, 'handlers', errors, idFor);

	if (triggers.length === 0) {
		errors.push('The action needs at least one trigger.');
	}

	if (handlers.length === 0) {
		errors.push('The action needs at least one handler.');
	}

	return {
		record: {
			name: action.name?.trim() || 'AI action',
			group: action.group?.trim() || undefined,
			triggers,
			handlers
		},
		errors
	};
}

/** Sends a request, validates the answer and does one repair round when it doesn't validate. */
async function requestAction(
	app: PluginAppApi,
	body: Record<string, unknown>,
	index: CatalogIndex,
	keepIds: ReadonlySet<string>,
	signal: AbortSignal | undefined
): Promise<GenerateResult> {
	let response = await app.auth.send<GenerateResponse>(GENERATE_ROUTE, {
		method: 'POST',
		body,
		signal
	});
	let conversion = convert(response.action, index, keepIds);

	if (conversion.errors.length > 0) {
		response = await app.auth.send<GenerateResponse>(GENERATE_ROUTE, {
			method: 'POST',
			body: { ...body, previousAttempt: response.raw, errors: conversion.errors },
			signal
		});
		conversion = convert(response.action, index, keepIds);
	}

	return {
		record: conversion.record,
		notes: [...(response.action.notes ?? []), ...conversion.errors],
		remaining: response.remaining
	};
}

/**
 * Generates a draft action from a description: builds the catalog of installed
 * triggers/handlers, asks the cloud route, validates the result against the
 * catalog and does one repair round when it does not validate.
 */
export async function generateAction(
	app: PluginAppApi,
	prompt: string,
	signal?: AbortSignal
): Promise<GenerateResult> {
	const catalog = await buildCatalog(app);
	const index = indexCatalog(catalog);
	const body = { prompt, catalog: serializeCatalog(catalog) };

	return requestAction(app, body, index, new Set(), signal);
}

function toGeneratedHandler(handler: DraftHandler): GeneratedHandler {
	return {
		id: handler.id,
		handlerTypeId: handler.handlerTypeId,
		fields: handler.fields.map((field) => ({
			key: field.key,
			valueJson: JSON.stringify(field.value ?? null)
		})),
		thenHandlers: (handler.thenHandlers ?? []).map(toGeneratedHandler),
		elseHandlers: (handler.elseHandlers ?? []).map(toGeneratedHandler)
	};
}

/** The model's output shape for an existing action, sent as `currentAction` in edit mode. */
function toGeneratedAction(record: EditableRecord): GeneratedAction {
	return {
		name: record.name,
		group: record.group ?? '',
		triggers: record.triggers.map((trigger) => ({
			id: trigger.id,
			triggerTypeId: trigger.triggerTypeId,
			conditionsJson: JSON.stringify(trigger.conditions)
		})),
		handlers: record.handlers.map(toGeneratedHandler),
		notes: []
	};
}

function collectHandlers(handlers: DraftHandler[], into = new Map<string, DraftHandler>()) {
	for (const handler of handlers) {
		into.set(handler.id, handler);
		collectHandlers(handler.thenHandlers ?? [], into);
		collectHandlers(handler.elseHandlers ?? [], into);
	}
	return into;
}

/** Settings the model doesn't see (blocking, per-handler config) carry over to kept handlers. */
function restoreHiddenSettings(handlers: DraftHandler[], original: Map<string, DraftHandler>): void {
	for (const handler of handlers) {
		const before = original.get(handler.id);
		if (before) {
			if (before.blocking !== undefined) {
				handler.blocking = before.blocking;
			}
			if (before.config !== undefined) {
				handler.config = structuredClone(before.config);
			}
		}
		restoreHiddenSettings(handler.thenHandlers ?? [], original);
		restoreHiddenSettings(handler.elseHandlers ?? [], original);
	}
}

/**
 * Changes an existing action from a description. Untouched triggers and handlers keep their
 * ids (and hidden settings), so the editor shows only what changed. Nothing is saved.
 */
export async function editAction(
	app: PluginAppApi,
	current: EditableRecord,
	prompt: string,
	signal?: AbortSignal
): Promise<EditResult> {
	const catalog = await buildCatalog(app);
	const index = indexCatalog(catalog);
	const originalHandlers = collectHandlers(current.handlers);
	const originalIds = new Set([
		...current.triggers.map((trigger) => trigger.id),
		...originalHandlers.keys()
	]);
	const body = {
		prompt,
		catalog: serializeCatalog(catalog),
		currentAction: JSON.stringify(toGeneratedAction(current))
	};

	const result = await requestAction(app, body, index, originalIds, signal);
	restoreHiddenSettings(result.record.handlers, originalHandlers);

	const nextIds = new Set([
		...result.record.triggers.map((trigger) => trigger.id),
		...collectHandlers(result.record.handlers).keys()
	]);

	return {
		...result,
		changes: {
			added: [...nextIds].filter((id) => !originalIds.has(id)).length,
			removed: [...originalIds].filter((id) => !nextIds.has(id)).length
		}
	};
}
