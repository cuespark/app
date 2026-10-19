<script lang="ts">
	import type { InputSize } from './input-size-classes';
	import type { InputTextAction } from './input-text-action';
	import type { HTMLInputAttributes } from 'svelte/elements';

	import Icon from '@iconify/svelte';
	import { useId } from 'bits-ui';
	import { onDestroy } from 'svelte';

	import { tooltip } from '../../attachments';
	import { cn } from '../../utils';
	import { COPIED_ICON, COPY_ICON, CopyFeedback } from '../copy-button/copy-feedback.svelte';
	import {
		inputFieldAdornmentBorder,
		inputFieldBorder,
		inputFieldDisabled,
		inputFieldErrorMessage,
		inputFieldFocusRing,
		inputFieldGroup,
		inputFieldSurface
	} from './input-field-classes';
	import {
		inputAdornmentSizeClasses,
		inputIconSizeClasses,
		inputPaddingClasses,
		inputShellSizeClasses
	} from './input-size-classes';
	import Label from './label.svelte';

	type TrailingButton = InputTextAction & {
		key: string;
		pressed?: boolean;
		class?: string;
	};

	type Props = {
		label?: string;
		prependIcon?: string;
		appendIcon?: string;
		copyable?: boolean;
		copyLabel?: string;
		copiedLabel?: string;
		/** Extra buttons after the copy and password toggles, joined to the input. */
		actions?: InputTextAction[];
		error?: string;
		size?: InputSize;
	} & Omit<HTMLInputAttributes, 'size'>;

	let {
		label,
		id = useId(),
		prependIcon,
		appendIcon,
		copyable = false,
		copyLabel = 'Copy',
		copiedLabel = 'Copied',
		actions = [],
		error,
		size = 'md',
		readonly,
		value,
		tabindex,
		class: className,
		...props
	}: Props = $props();

	let showPassword = $state(false);
	const copyFeedback = new CopyFeedback();
	const copied = $derived(copyFeedback.isCopied());

	const isPasswordField = $derived(props.type === 'password');

	const trailingButtons = $derived.by((): TrailingButton[] => {
		const buttons: TrailingButton[] = [];

		if (copyable) {
			buttons.push({
				key: 'copy',
				icon: copied ? COPIED_ICON : COPY_ICON,
				label: copied ? copiedLabel : copyLabel,
				onClick: () => void copyFeedback.copy(String(value ?? ''), 'value'),
				class: copied ? 'text-success-400' : undefined
			});
		}

		if (isPasswordField) {
			buttons.push({
				key: 'password',
				icon: showPassword ? 'ri:eye-off-line' : 'ri:eye-line',
				label: showPassword ? 'Hide password' : 'Show password',
				onClick: () => (showPassword = !showPassword),
				pressed: showPassword
			});
		}

		actions.forEach((action, index) => buttons.push({ ...action, key: `action-${index}` }));

		return buttons;
	});

	const hasRightAdornment = $derived(Boolean(appendIcon) || trailingButtons.length > 0);
	const inputReadonly = $derived(copyable ? (readonly ?? true) : readonly);
	const isCopyableReadonly = $derived(copyable && inputReadonly);

	onDestroy(() => copyFeedback.destroy());
</script>

<div class={cn('relative grid w-full min-w-0 gap-2', className)}>
	{#if label}
		<Label for={id}>{label}</Label>
	{/if}
	<div
		class={cn(
			'relative flex w-full min-w-0 items-stretch rounded-lg',
			inputFieldGroup,
			inputShellSizeClasses[size],
			!isCopyableReadonly && inputFieldFocusRing(error)
		)}
	>
		{#if prependIcon}
			<span
				class={cn(
					'grid h-full place-items-center rounded-l-lg border text-dark-50 transition-colors',
					inputFieldAdornmentBorder(error),
					inputFieldSurface,
					inputAdornmentSizeClasses[size]
				)}
			>
				<Icon icon={prependIcon} class={inputIconSizeClasses[size]} />
			</span>
		{/if}
		<input
			{id}
			aria-invalid={error ? true : undefined}
			{value}
			readonly={inputReadonly}
			tabindex={isCopyableReadonly ? -1 : tabindex}
			{...props}
			class={cn(
				'box-border h-full min-h-0 min-w-0 w-full appearance-none truncate border outline-none transition-colors',
				inputFieldSurface,
				inputFieldDisabled,
				inputPaddingClasses[size],
				inputFieldBorder(error),
				{
					'rounded-l-none rounded-r-lg border-l-0': prependIcon && !hasRightAdornment,
					'rounded-l-none border-l-0': prependIcon && hasRightAdornment,
					'rounded-l-lg rounded-r-none border-r-0': !prependIcon && hasRightAdornment,
					'rounded-lg': !prependIcon && !hasRightAdornment
				}
			)}
			type={isPasswordField ? (showPassword ? 'text' : 'password') : props.type}
		/>
		{#if appendIcon}
			<span
				class={cn(
					'grid h-full place-items-center text-dark-50 transition-colors',
					inputAdornmentSizeClasses[size],
					trailingButtons.length > 0
						? cn('border-y border-r-0 border-l', inputFieldAdornmentBorder(error))
						: cn('rounded-r-lg border border-l-0', inputFieldAdornmentBorder(error))
				)}
			>
				<Icon icon={appendIcon} class={inputIconSizeClasses[size]} />
			</span>
		{/if}
		{#each trailingButtons as button, index (button.key)}
			{@const isLast = index === trailingButtons.length - 1}
			<button
				type="button"
				class={cn(
					'grid h-full place-items-center border-y border-l text-dark-50 transition-colors hover:bg-dark-600 disabled:cursor-not-allowed disabled:opacity-50',
					isLast ? 'rounded-r-lg border-r' : 'border-r-0',
					inputFieldAdornmentBorder(error),
					inputFieldSurface,
					inputAdornmentSizeClasses[size],
					button.class
				)}
				aria-label={button.label}
				aria-pressed={button.pressed}
				disabled={button.disabled}
				onclick={button.onClick}
				{@attach tooltip(() => button.label)}
			>
				<Icon icon={button.icon} class={inputIconSizeClasses[size]} />
			</button>
		{/each}
	</div>
	{#if error}
		<p class={inputFieldErrorMessage}>{error}</p>
	{/if}
</div>
