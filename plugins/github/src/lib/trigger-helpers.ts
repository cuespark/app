import type { GitHubEventName } from './poller';
import type {
	Action,
	ActionTrigger,
	ConditionGroupNode,
	FieldValue,
	TriggerTestFn
} from '@cuespark/plugin';

import { evaluateConditionTree } from '../evaluate-conditions';
import { resolveConditionValue } from '../resolve-condition-value';
import { subscribeGitHubEvent } from './poller';
import { disposeTriggerSubscription, setTriggerSubscription } from './subscription';

export function createDeactivate() {
	return (_action: Action, trigger: ActionTrigger) => {
		disposeTriggerSubscription(trigger);
	};
}

export function createOnTest<TContext>(factory: () => TContext): TriggerTestFn {
	return (_action, _trigger) => factory();
}

export function evaluateWith(
	conditions: ConditionGroupNode,
	context: unknown,
	evaluators: Record<string, (value: FieldValue) => boolean>
): boolean {
	return evaluateConditionTree(conditions, (key, value) => {
		const evaluate = evaluators[key];

		if (!evaluate) {
			return false;
		}

		return evaluate(resolveConditionValue(value, context));
	});
}

function collectConditionValues(group: ConditionGroupNode, key: string): string[] {
	const values = new Set<string>();

	const visit = (node: ConditionGroupNode['children'][number]) => {
		if (node.kind === 'group') {
			node.children.forEach(visit);
			return;
		}

		if (node.key === key && typeof node.value === 'string' && node.value.trim()) {
			values.add(node.value.trim());
		}
	};

	group.children.forEach(visit);

	return [...values];
}

/**
 * Activate a trigger by polling every repository picked in its `repository` conditions.
 * `getParams` lets a trigger poll per extra value (for example one poll per branch).
 */
export function createRepositoryActivate<TContext>(
	event: GitHubEventName,
	validate: (conditions: ConditionGroupNode, context: TContext) => boolean,
	getParams: (conditions: ConditionGroupNode) => string[] = () => ['']
) {
	return (action: Action, trigger: ActionTrigger) => {
		const repositories = collectConditionValues(trigger.conditions, 'repository');
		const params = getParams(trigger.conditions);
		const unsubscribers = repositories.flatMap((repository) =>
			params.map((param) =>
				subscribeGitHubEvent<TContext>(
					repository,
					event,
					(context) => {
						if (validate(trigger.conditions, context)) {
							action.fire(trigger, context);
						}
					},
					param
				)
			)
		);

		setTriggerSubscription(trigger, {
			dispose: () => {
				for (const unsubscribe of unsubscribers) {
					unsubscribe();
				}
			}
		});
	};
}

/** One poll per branch condition value, or the default branch when none is set. */
export function branchParams(conditions: ConditionGroupNode): string[] {
	const branches = collectConditionValues(conditions, 'branch');

	return branches.length > 0 ? branches : [''];
}
