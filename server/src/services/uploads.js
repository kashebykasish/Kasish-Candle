const cloudinary = require('cloudinary').v2;
const env = require('../config/env');
const { ApiError } = require('../utils/helpers');
const { hasImageSignature } = require('../middleware');

if (env.has.cloudinary) {
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
}

function uploadBuffer(file, folder = 'kashe') {
  if (!env.has.cloudinary) throw new ApiError(503, 'Image uploads are not configured. Add Cloudinary credentials to the server environment.');
  if (!hasImageSignature(file.buffer)) throw new ApiError(400, `"${file.originalname}" is not a valid image`);
  return new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, resource_type: 'image', transformation: [{ quality: 'auto', fetch_format: 'auto' }] }, (err, r) =>
        err ? reject(new ApiError(502, 'Image upload failed')) : resolve({ url: r.secure_url, publicId: r.public_id })
      )
      .end(file.buffer);
  });
}

async function deleteImage(publicId) {
  if (!env.has.cloudinary || !publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch (e) { console.error('[cloudinary] delete failed', e.message); }
}

module.exports = { uploadBuffer, deleteImage };
