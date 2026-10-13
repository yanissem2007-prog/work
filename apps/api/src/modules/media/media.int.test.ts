import crypto from 'crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { useTestApp } from '../../test/harness';

const h = useTestApp();

type CloudinaryEnv = {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
};

async function setCloudinary(values: CloudinaryEnv) {
  const { env } = await import('../../config/env');
  Object.assign(env, values);
}

describe('POST /api/v1/media/sign', () => {
  beforeEach(async () => {
    await setCloudinary({
      CLOUDINARY_CLOUD_NAME: 'work-dz',
      CLOUDINARY_API_KEY: 'key-123',
      CLOUDINARY_API_SECRET: 's3cr3t'
    });
  });

  it('requires a token', async () => {
    expect((await request(h.app).post('/api/v1/media/sign').send({})).status).toBe(401);
  });

  it('answers 503 when Cloudinary is not configured', async () => {
    await setCloudinary({ CLOUDINARY_API_SECRET: undefined });
    const u = await h.user('m1');
    const res = await request(h.app).post('/api/v1/media/sign').set(h.auth(u.token)).send({});
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('NOT_CONFIGURED');
  });

  it('signs an upload into the user folder by default with a verifiable signature', async () => {
    const u = await h.user('m2');
    const res = await request(h.app).post('/api/v1/media/sign').set(h.auth(u.token)).send({});
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d).toMatchObject({
      cloudName: 'work-dz',
      apiKey: 'key-123',
      folder: `work/${u.id}`,
      uploadUrl: 'https://api.cloudinary.com/v1_1/work-dz/auto/upload'
    });
    const expected = crypto
      .createHash('sha1')
      .update(`folder=${d.folder}&timestamp=${d.timestamp}s3cr3t`)
      .digest('hex');
    expect(d.signature).toBe(expected);
    expect(JSON.stringify(res.body)).not.toContain('s3cr3t');
  });

  it('accepts a simple folder name such as "cvs"', async () => {
    const u = await h.user('m3');
    const res = await request(h.app).post('/api/v1/media/sign').set(h.auth(u.token)).send({ folder: 'cvs' });
    expect(res.status).toBe(200);
    expect(res.body.data.folder).toBe('cvs');
  });

  it('refuses a folder that would smuggle extra signed parameters', async () => {
    const u = await h.user('m4');
    const res = await request(h.app)
      .post('/api/v1/media/sign')
      .set(h.auth(u.token))
      .send({ folder: 'cvs&overwrite=true&public_id=work/someone/avatar' });
    expect(res.status).toBe(400);
  });
});
