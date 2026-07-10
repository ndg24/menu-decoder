import { S3Client, PutObjectCommand, HeadObjectCommand } from '@aws-sdk/client-s3';

let _r2: S3Client | null = null;

export function getR2(): S3Client {
  if (!_r2) {
    _r2 = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
      },
    });
  }
  return _r2;
}

export function getR2Bucket(): string {
  return process.env.R2_BUCKET_NAME!;
}

export function getR2PublicUrl(): string {
  return process.env.R2_PUBLIC_URL!;
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    await getR2().send(new HeadObjectCommand({ Bucket: getR2Bucket(), Key: key }));
    return true;
  } catch {
    return false;
  }
}
