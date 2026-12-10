export type Mode = 'day' | 'night';
export type Size = 'S' | 'M' | 'L';
export type Paper = 'a4' | 'letter';
export type DeckType = 'short' | 'feature' | 'series' | 'limited-series' | 'documentary' | 'animation' | 'lookbook' | 'festival' | 'proof-of-concept' | 'one-sheet';
export type TypeRole = 'display' | 'title' | 'subtitle' | 'body' | 'caption' | 'label' | 'stat' | 'quote' | 'folio' | 'credits';
export type ColorRole = 'paper' | 'ink' | 'ink-muted' | 'accent' | 'accent-ink' | 'picture-scrim' | 'ink-on-picture' | 'rule';
export type FontRole = 'display' | 'body' | 'mono';
export type Oklch = readonly [lightness: number, chroma: number, hue: number];
export type HorizontalAlign = 'left' | 'center' | 'right';
export type VerticalAnchor = 'top' | 'center' | 'bottom';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface CanvasTokens {
  width: number;
  height: number;
}

export interface GridTokens {
  step: number;
  margin: number;
  gutter: number;
  columns: number;
  baseline: number;
}

export interface RoleTokens {
  font: FontRole;
  minimum: number;
  purpose: string;
}

export interface TypeSetting {
  size: number;
  lineHeight: number;
  letterSpacing: number;
}

export interface Scale {
  id: Size;
  purpose: string;
  roles: Record<TypeRole, TypeSetting>;
}

export interface Palette {
  id: string;
  name: string;
  purpose: string;
  genres: string[];
  colors: Record<Mode, Record<ColorRole, Oklch>>;
}

export interface FontFace {
  google: string;
  canva: string;
  canva_verified: false;
  license: 'OFL-1.1';
  preview: string;
  previewFamily?: string;
  weight: number;
  availability: string;
}

export interface FontPair {
  id: string;
  name: string;
  purpose: string;
  genres: string[];
  faces: Record<FontRole, FontFace>;
}

export interface Teaching {
  minWords: number;
  maxWords: number;
  placeholder: string;
  example: string;
  caveat: string;
}

export interface SlotLayer {
  type: 'text';
  id: string;
  hideWhenEmpty?: boolean;
  beat: string;
  role: TypeRole;
  color: ColorRole;
  box: Rect;
  align: HorizontalAlign;
  anchor: VerticalAnchor;
  teaching: Teaching;
}

export interface ImageLayer {
  type: 'image';
  id: string;
  box: Rect;
  aspect: number;
  align: HorizontalAlign;
  anchor: VerticalAnchor;
  fit: 'cover' | 'contain';
  focal: readonly [x: number, y: number];
  plate?: string;
  artDirection: string;
}

export interface ShapeLayer {
  type: 'shape';
  id: string;
  box: Rect;
  color: ColorRole;
  opacity?: number;
  shape: 'rect' | 'ellipse';
  intentionalGridBreak?: string;
}

export type Layer = SlotLayer | ImageLayer | ShapeLayer;

export interface Rationale {
  beat: string;
  why_this_composition: string;
  use_when: string;
  avoid_when: string;
  pairs_with: string[];
  teaches: string;
  precedent: string[];
}

export interface ArrangementLayer {
  id: string;
  box?: Rect;
  align?: HorizontalAlign;
  anchor?: VerticalAnchor;
  aspect?: number;
  focal?: readonly [x: number, y: number];
}

export interface Arrangement {
  id: string;
  name: string;
  why: string;
  layers: ArrangementLayer[];
}

export interface VariantAxes {
  arrangements?: Arrangement[];
  ratios?: number[];
  focals?: Array<readonly [x: number, y: number]>;
  densities?: Array<'lean' | 'standard' | 'expansive'>;
  mirrors?: boolean[];
  anchors?: Array<'top' | 'bottom'>;
  emphasis?: Array<'type-led' | 'picture-led'>;
  backgrounds?: Array<'color' | 'plate' | 'full-bleed'>;
  pictureCounts?: number[];
  rule: string;
}

export interface Layout {
  id: string;
  paper?: Paper;
  family: string;
  name: string;
  beat: string;
  purpose: string;
  rationale: Rationale;
  deckTypes: DeckType[];
  modes: Mode[];
  tags: string[];
  soul: string;
  background: ColorRole;
  layers: Layer[];
  axes: VariantAxes;
}

export interface ImageAsset {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export interface PositionedText extends Rect {
  type: 'text';
  id: string;
  beat: string;
  role: TypeRole;
  text: string;
  sourceIds: string[];
  font: string;
  canvaFont: string;
  fontWeight: number;
  fontFile: string;
  size: number;
  lineHeight: number;
  letterSpacing: number;
  align: HorizontalAlign;
  anchor: VerticalAnchor;
  color: string;
  background: string;
  teaching: Teaching;
  placeholder: boolean;
  lines?: string[];
}

export interface PositionedImage extends Rect {
  type: 'image';
  id: string;
  asset?: ImageAsset;
  focal: readonly [x: number, y: number];
  fit: 'cover' | 'contain';
  artDirection: string;
}

export interface PositionedShape extends Rect {
  type: 'shape';
  id: string;
  shape: 'rect' | 'ellipse';
  color: string;
  opacity: number;
}

export type PositionedBox = PositionedText | PositionedImage | PositionedShape;

export interface Slide {
  id: string;
  paper?: Paper;
  title: string;
  width: number;
  height: number;
  background: string;
  boxes: PositionedBox[];
}

export interface CopyValue {
  text: string;
  sourceIds?: string[];
}

export interface SampleBlock {
  id: string;
  beat: string;
  text: string;
  words: number;
}

export interface SampleProject {
  id: string;
  deckType: DeckType;
  genre: string;
  title: string;
  blocks: SampleBlock[];
  raw: string;
  rawExpected: Array<SampleBlock & { label: string | null }>;
  stories?: { lean: SampleBlock[]; expansive: SampleBlock[] };
}

export interface RecipePage {
  beat: string;
  reason: string;
  optional?: boolean;
}

export interface DeckRecipe {
  id: DeckType;
  name: string;
  pages: RecipePage[];
  spares: RecipePage[];
}
