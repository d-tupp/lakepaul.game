export const CENTER_LAT = 44.863266;
export const CENTER_LON = -64.692142;
export const RADIUS_KM = 15;
export const GRID_RES = 160;
export const VERT_EXAG = 1.4;
export const TILE_ZOOM = 12;
export const SAT_ZOOM = 13;
export const WATER_LEVEL = 206;

export const WALK_SPEED = 5.4;
export const ATV_SPEED = 18;
export const PLANE_SPEED = 55;

export const M_PER_DEG_LAT = 111320;
export const M_PER_DEG_LON = 111320 * Math.cos(CENTER_LAT * Math.PI / 180);
export const HALF_SIZE_M = RADIUS_KM * 1000;
export const DEG_LAT = HALF_SIZE_M / M_PER_DEG_LAT;
export const DEG_LON = HALF_SIZE_M / M_PER_DEG_LON;