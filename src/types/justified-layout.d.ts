declare module 'justified-layout' {
  interface LayoutBox {
    aspectRatio: number;
    top: number;
    left: number;
    width: number;
    height: number;
  }
  interface LayoutConfig {
    containerWidth?: number;
    containerPadding?: number | { top: number; right: number; bottom: number; left: number };
    boxSpacing?: number | { horizontal: number; vertical: number };
    targetRowHeight?: number;
    targetRowHeightTolerance?: number;
    maxNumRows?: number;
    forceAspectRatio?: boolean | number;
    showWidows?: boolean;
  }
  interface LayoutResult {
    containerHeight: number;
    widowCount: number;
    boxes: LayoutBox[];
  }
  export default function justifiedLayout(input: number[] | { width: number; height: number }[], config?: LayoutConfig): LayoutResult;
}
