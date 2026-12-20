export const uploadMB = process.env.NEXT_PUBLIC_UPLOAD_MB === '4' ? 4 : 5
export const maxFileBytes = uploadMB * 1_000_000
