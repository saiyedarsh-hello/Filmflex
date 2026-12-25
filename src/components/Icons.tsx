import { SymbolView, type SFSymbol } from 'expo-symbols';
import React from 'react';
import { Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

type AndroidSymbolName = React.ComponentProps<typeof SymbolView>['name'] extends infer N
  ? N extends { android?: infer A }
    ? NonNullable<A>
    : never
  : never;

export type AppIconName =
  | 'home'
  | 'home_filled'
  | 'explore'
  | 'add'
  | 'list'
  | 'bookmark'
  | 'bookmark_border'
  | 'bookmark_added'
  | 'search'
  | 'close'
  | 'back'
  | 'chevron_left'
  | 'chevron_right'
  | 'star'
  | 'star_half'
  | 'star_outline'
  | 'favorite'
  | 'favorite_border'
  | 'repeat'
  | 'delete'
  | 'play'
  | 'external'
  | 'check'
  | 'person'
  | 'person_add'
  | 'people'
  | 'lock'
  | 'logout'
  | 'edit'
  | 'visibility'
  | 'visibility_off'
  | 'settings'
  | 'send';

const ICON_MAP: Record<AppIconName, { ios: SFSymbol; android: AndroidSymbolName }> = {
  home: { ios: 'house', android: 'home' },
  home_filled: { ios: 'house.fill', android: 'home_filled' },
  explore: { ios: 'safari', android: 'explore' },
  add: { ios: 'plus', android: 'add' },
  list: { ios: 'list.bullet', android: 'format_list_bulleted' },
  bookmark: { ios: 'bookmark.fill', android: 'bookmark' },
  bookmark_border: { ios: 'bookmark', android: 'bookmark_border' },
  bookmark_added: { ios: 'bookmark.fill', android: 'bookmark_added' },
  search: { ios: 'magnifyingglass', android: 'search' },
  close: { ios: 'xmark', android: 'close' },
  back: { ios: 'chevron.left', android: 'arrow_back' },
  chevron_left: { ios: 'chevron.left', android: 'chevron_left' },
  chevron_right: { ios: 'chevron.right', android: 'chevron_right' },
  star: { ios: 'star.fill', android: 'star' },
  star_half: { ios: 'star.leadinghalf.filled', android: 'star_half' },
  star_outline: { ios: 'star', android: 'star_outline' },
  favorite: { ios: 'heart.fill', android: 'favorite' },
  favorite_border: { ios: 'heart', android: 'favorite_border' },
  repeat: { ios: 'repeat', android: 'repeat' },
  delete: { ios: 'trash', android: 'delete_outline' },
  play: { ios: 'play.fill', android: 'play_arrow' },
  external: { ios: 'arrow.up.right', android: 'open_in_new' },
  check: { ios: 'checkmark', android: 'check' },
  person: { ios: 'person.fill', android: 'person' },
  person_add: { ios: 'person.badge.plus', android: 'person_add' },
  people: { ios: 'person.2.fill', android: 'people' },
  lock: { ios: 'lock.fill', android: 'lock' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout' },
  edit: { ios: 'pencil', android: 'edit' },
  visibility: { ios: 'eye', android: 'visibility' },
  visibility_off: { ios: 'eye.slash', android: 'visibility_off' },
  settings: { ios: 'gearshape.fill', android: 'settings' },
  send: { ios: 'paperplane.fill', android: 'send' },
};

interface IconProps {
  size?: number;
  color?: string;
}

export function AppIcon({
  name,
  size = 20,
  color = Palette.iconDefault,
}: {
  name: AppIconName;
  size?: number;
  color?: string;
}) {
  const mapped = ICON_MAP[name];
  return (
    <SymbolView
      name={{ ios: mapped.ios, android: mapped.android, web: mapped.android }}
      size={size}
      tintColor={color}
      fallback={<View style={{ width: size, height: size }} />}
    />
  );
}

export function HomeIcon({
  size = 22,
  color = Palette.iconDefault,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return <AppIcon name={filled ? 'home_filled' : 'home'} size={size} color={color} />;
}

export function DiscoverIcon({ size = 22, color = Palette.iconDefault }: IconProps) {
  return <AppIcon name="explore" size={size} color={color} />;
}

export function PlusIcon({ size = 22, color = Palette.glassInk }: IconProps) {
  return <AppIcon name="add" size={size} color={color} />;
}

export function MyListIcon({ size = 22, color = Palette.iconDefault }: IconProps) {
  return <AppIcon name="list" size={size} color={color} />;
}

export function WatchlistIcon({
  size = 22,
  color = Palette.iconDefault,
  filled = false,
}: IconProps & { filled?: boolean }) {
  return <AppIcon name={filled ? 'bookmark' : 'bookmark_border'} size={size} color={color} />;
}

export function SearchIcon({ size = 20, color = Palette.iconDefault }: IconProps) {
  return <AppIcon name="search" size={size} color={color} />;
}

export function CloseIcon({ size = 18, color = Palette.textSecondary }: IconProps) {
  return <AppIcon name="close" size={size} color={color} />;
}

export function BackArrowIcon({ size = 18, color = Palette.textPrimary }: IconProps) {
  return <AppIcon name="chevron_left" size={size} color={color} />;
}

export function GlyphIcon({
  glyph,
  size = 16,
  color = Palette.textPrimary,
}: {
  glyph: string;
  size?: number;
  color?: string;
}) {
  return (
    <Text
      selectable={false}
      style={{
        fontSize: size,
        lineHeight: size + 3,
        color,
        fontWeight: '700',
        includeFontPadding: false,
      }}
    >
      {glyph}
    </Text>
  );
}
