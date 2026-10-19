import type { ConditionGroupNode, FieldValue } from '@stream-kit/plugin';

export function findConditionValue(
	conditions: ConditionGroupNode,
	key: string
): FieldValue | undefined {
	for (const child of conditions.children) {
		if (child.kind === 'condition' && child.key === key) {
			return child.value;
		}

		if (child.kind === 'group') {
			const nested = findConditionValue(child, key);

			if (nested !== undefined) {
				return nested;
			}
		}
	}

	return undefined;
}

export function evaluateConditionTree(
	group: ConditionGroupNode,
	evaluators: Record<string, (value: FieldValue) => boolean>
): boolean {
	if (group.children.length === 0) {
		return true;
	}

	let result = evaluateNode(group.children[0], evaluators);

	for (let index = 1; index < group.children.length; index++) {
		const child = group.children[index];
		const passed = evaluateNode(child, evaluators);

		result = (child.operator ?? 'and') === 'and' ? result && passed : result || passed;
	}

	return result;
}

function evaluateNode(
	node: ConditionGroupNode['children'][number],
	evaluators: Record<string, (value: FieldValue) => boolean>
): boolean {
	if (node.kind === 'group') {
		return evaluateConditionTree(node, evaluators);
	}

	const evaluate = evaluators[node.key];
	if (!evaluate) {
		return true;
	}

	const passed = evaluate(node.value);
	return node.negate ? !passed : passed;
}
