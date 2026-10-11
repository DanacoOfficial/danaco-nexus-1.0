import { type ReactElement, type ReactNode } from 'react';

/** DOM stand-ins for the React Native components the design system uses, so the components can be rendered in jsdom. */

interface HostProps {
  children?: ReactNode;
  accessibilityRole?: string;
  accessibilityLabel?: string;
  accessibilityState?: { checked?: boolean; selected?: boolean; disabled?: boolean; busy?: boolean };
  accessibilityLiveRegion?: string;
  testID?: string;
  style?: unknown;
}

function attributes(props: HostProps): Record<string, string | boolean | undefined> {
  const state = props.accessibilityState ?? {};
  return {
    role: props.accessibilityRole,
    'aria-label': props.accessibilityLabel,
    'aria-checked': state.checked,
    'aria-selected': state.selected,
    'aria-busy': state.busy,
    'aria-live': props.accessibilityLiveRegion,
    'data-testid': props.testID,
  };
}

export const StyleSheet = {
  create: <T,>(styles: T): T => styles,
};

export const Platform = { OS: 'android' };

export const AccessibilityInfo = {
  announced: [] as string[],
  announceForAccessibility(message: string) {
    AccessibilityInfo.announced.push(message);
  },
};

export function View({ children, ...props }: HostProps) {
  return <div {...attributes(props)}>{children}</div>;
}

export function ScrollView({ children, ...props }: HostProps & { ref?: unknown }) {
  return <div {...attributes(props)}>{children}</div>;
}

export function KeyboardAvoidingView({ children, ...props }: HostProps) {
  return <div {...attributes(props)}>{children}</div>;
}

export function Text({ children, ...props }: HostProps) {
  return <span {...attributes(props)}>{children}</span>;
}

export function ActivityIndicator() {
  return <span role="progressbar" />;
}

export function Image({
  accessibilityLabel,
  source,
  accessible,
}: {
  accessibilityLabel?: string;
  source: unknown;
  accessible?: boolean;
}) {
  const uri =
    typeof source === 'object' && source !== null && 'uri' in source ? String(source.uri) : String(source);
  return <img alt={accessible === false ? '' : (accessibilityLabel ?? '')} data-source={uri} />;
}

interface PressableProps extends HostProps {
  onPress?: () => void;
  disabled?: boolean;
}

export function Pressable({ children, onPress, disabled, ...props }: PressableProps) {
  return (
    <button type="button" {...attributes(props)} disabled={disabled} onClick={onPress}>
      {children}
    </button>
  );
}

interface TextInputProps extends HostProps {
  value?: string;
  onChangeText?: (text: string) => void;
  onSubmitEditing?: () => void;
  placeholder?: string;
  editable?: boolean;
}

export function TextInput({
  value,
  onChangeText,
  onSubmitEditing,
  placeholder,
  editable = true,
  ...props
}: TextInputProps) {
  return (
    <input
      {...attributes(props)}
      value={value ?? ''}
      placeholder={placeholder}
      readOnly={!editable}
      onChange={(event) => {
        onChangeText?.(event.target.value);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onSubmitEditing?.();
      }}
    />
  );
}

export function Modal({
  visible,
  children,
  onRequestClose,
}: {
  visible: boolean;
  children?: ReactNode;
  onRequestClose?: () => void;
}) {
  if (!visible) return null;
  return (
    <div role="dialog" data-modal="" onKeyDown={(event) => event.key === 'Escape' && onRequestClose?.()}>
      {children}
    </div>
  );
}

interface FlatListProps<T> extends HostProps {
  data: readonly T[];
  renderItem: (info: { item: T; index: number }) => ReactElement;
  keyExtractor: (item: T) => string;
  ListEmptyComponent?: ReactElement;
}

export function FlatList<T>({
  data,
  renderItem,
  keyExtractor,
  ListEmptyComponent,
  ...props
}: FlatListProps<T>) {
  return (
    <div {...attributes(props)} role="list">
      {data.length === 0
        ? ListEmptyComponent
        : data.map((item, index) => <div key={keyExtractor(item)}>{renderItem({ item, index })}</div>)}
    </div>
  );
}
