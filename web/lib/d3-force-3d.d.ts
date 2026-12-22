declare module "d3-force-3d" {
  interface PositionForce {
    (alpha: number): void;
    strength(value: number): this;
  }

  export function forceX(): PositionForce;
  export function forceY(): PositionForce;
}
