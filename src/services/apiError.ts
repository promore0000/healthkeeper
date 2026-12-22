export class ApiError extends Error { constructor(public code: 'offline' | 'quota' | 'server' | 'preview', message: string) { super(message); } }
