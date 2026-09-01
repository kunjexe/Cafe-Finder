/**
 * IMPORTANT: for a physical device, "localhost" refers to the PHONE itself,
 * not your Mac — so it can never reach a backend running on your machine.
 * You need your Mac's LAN IP address instead.
 *
 * Find it with (on your Mac): ipconfig getifaddr en0
 * (or check System Settings -> Wi-Fi -> Details -> IP Address)
 *
 * Your phone and Mac must be on the SAME Wi-Fi network for this to work.
 * Also make sure the backend is started with --host 0.0.0.0, not the
 * default 127.0.0.1, or it won't accept connections from other devices:
 *
 *   uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
 */
export const API_BASE_URL = 'http://192.168.0.5:8000';

// Berlin center — used as the initial map region until we have the user's real location.
export const DEFAULT_REGION = {
  latitude: 52.52,
  longitude: 13.405,
  latitudeDelta: 0.1,
  longitudeDelta: 0.1,
};
