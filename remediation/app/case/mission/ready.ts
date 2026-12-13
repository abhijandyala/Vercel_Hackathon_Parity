import mission from './mission.json'

/** The case-2 page is linked only once mission.json holds a real (non-pending) result. */
export const missionReady: boolean = mission.status !== 'pending'
