// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-web/src/ui/index.ts
// Responsibility:   Implements index.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// Biblioteka komponentów Danaco Nexus. Opis i przykłady: frontend/src/ui/README.md.

export * from "./types";
export * from "./icons";

export { Button, IconButton, type ButtonProps, type ButtonVariant, type IconButtonProps } from "./button";
export { Kbd, type KbdProps } from "./kbd";
export { Badge, Tag, type BadgeProps, type TagProps } from "./badge";
export { Card, type CardProps } from "./card";

export { Field, klasyPola, opisPola, type FieldProps } from "./field";
export { Input, SearchInput, type InputProps, type SearchInputProps } from "./input";
export { Textarea, type TextareaProps } from "./textarea";
export { Select, type SelectOption, type SelectProps } from "./select";
export { Checkbox, type CheckboxProps } from "./checkbox";
export { Switch, type SwitchProps } from "./switch";

export { Dialog, type DialogProps, type DialogVariant } from "./dialog";
export { Sheet, type SheetProps, type SheetSide } from "./sheet";
export { Menu, type MenuEntry, type MenuItem, type MenuProps } from "./menu";
export { Tooltip, type TooltipProps } from "./tooltip";
export { Tabs, type TabItem, type TabsProps } from "./tabs";
export { Table, type TableColumn, type TableProps, type TableSort } from "./table";
export { ToastProvider, useToast, type ToastApi, type ToastOptions, type ToastVariant } from "./toast";

export { Progress, ProgressRing, Spinner, type ProgressProps, type ProgressRingProps, type SpinnerProps } from "./progress";
export { Skeleton, type SkeletonProps } from "./skeleton";
export { EmptyState, type EmptyStateProps, type EmptyStateVariant } from "./empty-state";

export { AgentStatus, czasZegara, type AgentRun, type AgentStatusProps, type AgentStepData, type AgentStepState } from "./agent-status";
export { BeforeAfterCompare, type BeforeAfterCompareProps } from "./before-after-compare";
export {
  CommandPalette,
  useCommandPaletteShortcut,
  type CommandGroup,
  type CommandItem,
  type CommandMode,
  type CommandPaletteProps,
} from "./command-palette";

export { useReducedMotion } from "./use-reduced-motion";
export { useReveal, type RevealOptions, type RevealResult } from "./use-reveal";
export { usePress, type PressOptions, type PressResult } from "./use-press";
export { Stagger, opoznienieKaskady, type StaggerProps } from "./stagger";
export { PageTransition, type PageTransitionProps } from "./page-transition";
export { GranicaBledu } from "./boundary-error";

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
