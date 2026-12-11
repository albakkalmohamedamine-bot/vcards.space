import { BusinessCard } from './types';
import { supabase } from './supabase';
import { AUTH_DISABLED_FOR_DEVELOPMENT } from './auth';

// Convert DB row to BusinessCard object
function mapRowToCard(row: any): BusinessCard {
  // Normalize multi_links while strictly preserving the user-defined display order
  let parsedMultiLinks: Record<string, any> = {};
  if (row.multi_links) {
    if (typeof row.multi_links === 'string') {
      try {
        parsedMultiLinks = JSON.parse(row.multi_links);
      } catch {
        parsedMultiLinks = {};
      }
    } else if (typeof row.multi_links === 'object') {
      parsedMultiLinks = { ...row.multi_links };
    }
  }

  // Ensure each channel array maintains exact sequential order
  const cleanMultiLinks: Record<string, Array<{ id: string; value: string; label: string }>> = {};
  const channelKeys = ['instagram', 'facebook', 'tiktok', 'snapchat', 'linkedin', 'twitter', 'youtube', 'whatsapp', 'email', 'address', 'website', 'phone', 'landline'];
  
  channelKeys.forEach(channel => {
    const rawList = parsedMultiLinks[channel];
    if (Array.isArray(rawList)) {
      cleanMultiLinks[channel] = rawList
        .filter(item => item && typeof item === 'object')
        .map((item, idx) => ({
          id: item.id || `sub_${channel}_${idx}_${Date.now()}`,
          value: item.value || item.url || '',
          label: item.label || '',
        }));
    }
  });

  const primaryLabels = parsedMultiLinks._primary_labels || {};

  return {
    slug: row.slug,
    owner_email: (row.owner_email || parsedMultiLinks._owner_email || '').toString().trim().toLowerCase(),
    name: row.name || '',
    tagline: row.tagline || '',
    themeColor: row.theme_color || '#25394d',
    logo: row.logo || '',
    cover_photo_url: row.cover_photo_url || row.cover_photo || '',
    language: row.language || 'en',
    layout: row.layout || 'design1',
    phone: row.phone || '',
    landline: row.landline || '',
    whatsapp: row.whatsapp || '',
    email: row.email || '',
    address: row.address || '',
    address_type: row.address_type || 'address',
    google_maps: row.google_maps || '',
    instagram: row.instagram || '',
    facebook: row.facebook || '',
    tiktok: row.tiktok || '',
    snapchat: row.snapchat || '',
    linkedin: row.linkedin || '',
    twitter: row.twitter || '',
    youtube: row.youtube || '',
    website: row.website || '',
    primary_action: row.primary_action || 'phone',
    primary_action_label: row.primary_action_label || '',
    avatar_border_radius: row.avatar_border_radius ?? 50,
    menu_pdf: row.menu_pdf || '',
    menu_pdf_name: row.menu_pdf_name || '',
    menu_label: row.menu_label || 'Our Menu',
    wifi_password: row.wifi_password || '',
    wifi_password_label: row.wifi_label || row.wifi_password_label || 'WiFi Password',
    instagram_label: row.instagram_label || 'Instagram',
    facebook_label: row.facebook_label || 'Facebook',
    tiktok_label: row.tiktok_label || 'TikTok',
    snapchat_label: row.snapchat_label || 'Snapchat',
    linkedin_label: row.linkedin_label || 'LinkedIn',
    twitter_label: row.twitter_label || 'X (Twitter)',
    youtube_label: row.youtube_label || 'YouTube',
    whatsapp_label: row.whatsapp_label || 'WhatsApp',
    email_label: row.email_label || 'Email',
    localisation_label: row.localisation_label || 'Location',
    website_label: row.website_label || 'Website',
    mobile_label: row.mobile_label || 'Call Us',
    landline_label: row.landline_label || 'Office Line',
    qr_logo_enabled: row.qr_logo_enabled ?? true,
    rate_us_enabled: row.rate_us_enabled ?? true,
    review_url: row.review_url || '',
    rate_us_label: row.rate_us_label || 'Rate Us / Leave 5 Stars',
    delivery_enabled: row.delivery_enabled ?? false,
    delivery_number: row.delivery_number || '',
    delivery_label: row.delivery_label || 'Delivery',
    first_priority_field: row.first_priority_field || '',
    quick_action_1: row.quick_action_1 || '',
    quick_action_2: row.quick_action_2 || '',
    quick_action_3: row.quick_action_3 || '',
    instagram_sub_label: primaryLabels.instagram || parsedMultiLinks.instagram_sub_label || row.instagram_sub_label || '',
    facebook_sub_label: primaryLabels.facebook || parsedMultiLinks.facebook_sub_label || row.facebook_sub_label || '',
    tiktok_sub_label: primaryLabels.tiktok || parsedMultiLinks.tiktok_sub_label || row.tiktok_sub_label || '',
    snapchat_sub_label: primaryLabels.snapchat || parsedMultiLinks.snapchat_sub_label || row.snapchat_sub_label || '',
    linkedin_sub_label: primaryLabels.linkedin || parsedMultiLinks.linkedin_sub_label || row.linkedin_sub_label || '',
    twitter_sub_label: primaryLabels.twitter || parsedMultiLinks.twitter_sub_label || row.twitter_sub_label || '',
    youtube_sub_label: primaryLabels.youtube || parsedMultiLinks.youtube_sub_label || row.youtube_sub_label || '',
    whatsapp_sub_label: primaryLabels.whatsapp || parsedMultiLinks.whatsapp_sub_label || row.whatsapp_sub_label || '',
    email_sub_label: primaryLabels.email || parsedMultiLinks.email_sub_label || row.email_sub_label || '',
    address_sub_label: primaryLabels.address || parsedMultiLinks.address_sub_label || row.address_sub_label || '',
    website_sub_label: primaryLabels.website || parsedMultiLinks.website_sub_label || row.website_sub_label || '',
    phone_sub_label: primaryLabels.phone || parsedMultiLinks.phone_sub_label || row.phone_sub_label || '',
    landline_sub_label: primaryLabels.landline || parsedMultiLinks.landline_sub_label || row.landline_sub_label || '',
    multi_links: {
      ...parsedMultiLinks,
      ...cleanMultiLinks,
    },
    bg_type: row.bg_type || row.background_type || (parsedMultiLinks._bg_settings && parsedMultiLinks._bg_settings.bg_type) || 'gradient',
    bg_niche: row.bg_niche || (parsedMultiLinks._bg_settings && parsedMultiLinks._bg_settings.bg_niche) || '',
    bg_custom_niche: row.bg_custom_niche || (parsedMultiLinks._bg_settings && parsedMultiLinks._bg_settings.bg_custom_niche) || '',
    bg_image_mode: row.bg_image_mode || (parsedMultiLinks._bg_settings && parsedMultiLinks._bg_settings.bg_image_mode) || 'auto',
    bg_image_url: row.bg_image_url || row.bg_image || row.background_url || row.background_image || (parsedMultiLinks._bg_settings && parsedMultiLinks._bg_settings.bg_image_url) || '',
  };
}

// Convert BusinessCard object to DB row
function mapCardToRow(card: BusinessCard) {
  // Store primary sub-labels & maintain ordered sub-button array inside multi_links JSON
  const multiLinksPayload: Record<string, any> = {};
  const primaryLabelsMap: Record<string, string> = {};

  const channelKeys = [
    'instagram', 'facebook', 'tiktok', 'snapchat', 'linkedin', 'twitter', 'youtube',
    'whatsapp', 'email', 'address', 'website', 'phone', 'landline'
  ];

  // 1. Maintain user-specified order of additional sub-buttons
  const rawMulti = card.multi_links;
  if (rawMulti && typeof rawMulti === 'object') {
    channelKeys.forEach(channel => {
      const list = rawMulti[channel];
      if (Array.isArray(list)) {
        // Keep in exact display order set by user
        multiLinksPayload[channel] = list.map((item, idx) => ({
          id: item.id || `sub_${channel}_${idx}`,
          value: item.value || (item as any).url || '',
          label: item.label || '',
        }));
      }
    });
  }

  // 2. Map primary sub-labels for sub-button #1 inside the modal
  const subLabelMap: Record<string, string | undefined> = {
    instagram: card.instagram_sub_label,
    facebook: card.facebook_sub_label,
    tiktok: card.tiktok_sub_label,
    snapchat: card.snapchat_sub_label,
    linkedin: card.linkedin_sub_label,
    twitter: card.twitter_sub_label,
    youtube: card.youtube_sub_label,
    whatsapp: card.whatsapp_sub_label,
    email: card.email_sub_label,
    address: card.address_sub_label,
    website: card.website_sub_label,
    phone: card.phone_sub_label,
    landline: card.landline_sub_label,
  };

  channelKeys.forEach(channel => {
    const subVal = subLabelMap[channel];
    if (subVal && subVal.trim()) {
      primaryLabelsMap[channel] = subVal.trim();
      multiLinksPayload[`${channel}_sub_label`] = subVal.trim();
    }
  });

  if (Object.keys(primaryLabelsMap).length > 0) {
    multiLinksPayload._primary_labels = primaryLabelsMap;
  }

  // Preserve background settings safely inside JSON without requiring immediate DB schema alteration
  multiLinksPayload._bg_settings = {
    bg_type: card.bg_type || 'gradient',
    bg_niche: card.bg_niche || '',
    bg_custom_niche: card.bg_custom_niche || '',
    bg_image_mode: card.bg_image_mode || 'auto',
    bg_image_url: card.bg_image_url || '',
  };

  const normalizedOwnerEmail = (card.owner_email || '').trim().toLowerCase();
  if (normalizedOwnerEmail) {
    multiLinksPayload._owner_email = normalizedOwnerEmail;
  }

  return {
    slug: card.slug,
    owner_email: normalizedOwnerEmail || null,
    name: card.name || '',
    tagline: card.tagline || '',
    theme_color: card.themeColor || '#25394d',
    logo: card.logo || null,
    cover_photo_url: card.cover_photo_url || null,
    language: card.language || 'en',
    layout: card.layout || 'design1',
    phone: card.phone || '',
    landline: card.landline || '',
    whatsapp: card.whatsapp || '',
    email: card.email || '',
    address: card.address || '',
    address_type: card.address_type || 'address',
    google_maps: card.google_maps || '',
    instagram: card.instagram || '',
    facebook: card.facebook || '',
    tiktok: card.tiktok || '',
    snapchat: card.snapchat || '',
    linkedin: card.linkedin || '',
    twitter: card.twitter || '',
    youtube: card.youtube || '',
    website: card.website || '',
    primary_action: card.primary_action || 'phone',
    primary_action_label: card.primary_action_label || null,
    avatar_border_radius: card.avatar_border_radius ?? 50,
    menu_pdf: card.menu_pdf || null,
    menu_pdf_name: card.menu_pdf_name || null,
    menu_label: card.menu_label || 'Our Menu',
    wifi_password: card.wifi_password || '',
    wifi_label: card.wifi_password_label || (card as any).wifi_label || null,
    instagram_label: card.instagram_label || null,
    facebook_label: card.facebook_label || null,
    tiktok_label: card.tiktok_label || null,
    snapchat_label: card.snapchat_label || null,
    linkedin_label: card.linkedin_label || null,
    twitter_label: card.twitter_label || null,
    youtube_label: card.youtube_label || null,
    whatsapp_label: card.whatsapp_label || null,
    email_label: card.email_label || null,
    localisation_label: card.localisation_label || null,
    website_label: card.website_label || null,
    mobile_label: card.mobile_label || null,
    landline_label: card.landline_label || null,
    qr_logo_enabled: card.qr_logo_enabled ?? true,
    rate_us_enabled: card.rate_us_enabled ?? true,
    review_url: card.review_url || null,
    rate_us_label: card.rate_us_label || null,
    delivery_enabled: card.delivery_enabled ?? false,
    delivery_number: card.delivery_number || null,
    delivery_label: card.delivery_label || null,
    first_priority_field: card.first_priority_field || null,
    quick_action_1: card.quick_action_1 || null,
    quick_action_2: card.quick_action_2 || null,
    quick_action_3: card.quick_action_3 || null,
    bg_type: card.bg_type || 'gradient',
    bg_niche: card.bg_niche || null,
    bg_custom_niche: card.bg_custom_niche || null,
    bg_image_mode: card.bg_image_mode || 'auto',
    bg_image_url: card.bg_image_url || null,
    multi_links: multiLinksPayload,
  };
}

// Helper to upload base64 file data URL or blob URL to Supabase storage bucket 'logos'
async function uploadBase64ToSupabaseStorage(fileData: string, prefix: string): Promise<string> {
  if (!fileData) return fileData;
  if (!fileData.startsWith('data:') && !fileData.startsWith('blob:')) {
    return fileData;
  }

  try {
    let contentType = 'application/octet-stream';
    let bytes: Uint8Array | null = null;
    let ext = 'png';
    // Strictly disallow SVG and HTML to prevent stored XSS attacks
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    const allowedDocTypes = ['application/pdf'];
    const allowedTypes = [...allowedImageTypes, ...allowedDocTypes];

    if (fileData.startsWith('data:')) {
      const matches = fileData.match(/^data:(.+);base64,(.+)$/);
      if (matches && matches.length === 3) {
        contentType = matches[1].toLowerCase();
        if (!allowedTypes.includes(contentType)) {
          throw new Error(`Unsupported file type: ${contentType}. Only JPEG, PNG, WebP, GIF, and PDF are allowed.`);
        }
        const base64String = matches[2];
        if (contentType.includes('pdf')) ext = 'pdf';
        else if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = 'jpg';
        else if (contentType.includes('webp')) ext = 'webp';
        else if (contentType.includes('gif')) ext = 'gif';
        else ext = 'png';

        const binaryStr = atob(base64String);
        const len = binaryStr.length;
        
        // Strict file-size limits: 5MB for images, 10MB for PDFs
        const maxBytes = contentType.includes('pdf') ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
        if (len > maxBytes) {
          throw new Error(`File exceeds size limit (${contentType.includes('pdf') ? '10MB' : '5MB'}).`);
        }

        bytes = new Uint8Array(len);
        for (let i = 0; i < len; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }
      }
    } else if (fileData.startsWith('blob:')) {
      try {
        const res = await fetch(fileData);
        if (res.ok) {
          const blob = await res.blob();
          contentType = (blob.type || 'application/pdf').toLowerCase();
          if (!allowedTypes.includes(contentType)) {
            throw new Error(`Unsupported file type: ${contentType}`);
          }
          if (contentType.includes('pdf')) ext = 'pdf';
          else if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = 'jpg';
          else if (contentType.includes('webp')) ext = 'webp';
          else if (contentType.includes('gif')) ext = 'gif';
          else ext = 'png';

          const maxBytes = contentType.includes('pdf') ? 10 * 1024 * 1024 : 5 * 1024 * 1024;
          if (blob.size > maxBytes) {
            throw new Error(`File exceeds size limit (${contentType.includes('pdf') ? '10MB' : '5MB'}).`);
          }

          const buffer = await blob.arrayBuffer();
          bytes = new Uint8Array(buffer);
        }
      } catch (err) {
        console.warn('Could not fetch blob URL:', err);
        throw err;
      }
    }

    if (!bytes) {
      if (fileData.startsWith('blob:')) {
        console.warn('Expired blob URL cannot be uploaded to storage:', fileData);
        return '';
      }
      return fileData;
    }

    // Sanitize prefix to prevent path traversal or special character abuse in bucket paths
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 50) || 'asset';
    const fileName = `${safePrefix}-${Date.now()}.${ext}`;

    const { error } = await supabase.storage
      .from('logos')
      .upload(fileName, bytes, {
        contentType,
        upsert: true,
      });

    if (error) {
      console.warn('Supabase storage upload error:', error);
      return fileData;
    }

    const { data: publicUrlData } = supabase.storage
      .from('logos')
      .getPublicUrl(fileName);

    return publicUrlData?.publicUrl || fileData;
  } catch (err) {
    console.warn('Error uploading file to Supabase storage:', err);
    return fileData;
  }
}

export async function getCards(): Promise<BusinessCard[]> {
  try {
    const { data: rows, error } = await supabase
      .from('business_cards')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(rows)) {
      return rows.map(mapRowToCard);
    }
    if (error) {
      console.error('Error fetching cards from Supabase:', error);
    }
  } catch (err) {
    console.error('Error fetching cards from Supabase:', err);
  }
  return [];
}

export async function getCardBySlug(slug: string): Promise<BusinessCard | undefined> {
  try {
    const { data: row, error } = await supabase
      .from('business_cards')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();

    if (!error && row) {
      return mapRowToCard(row);
    }
    if (error) {
      console.error('Error fetching card by slug from Supabase:', error);
    }
  } catch (err) {
    console.error('Error fetching card by slug from Supabase:', err);
  }
  return undefined;
}

export async function getCardsByOwnerEmail(email: string): Promise<BusinessCard[]> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail) return [];

  try {
    const { data: rows, error } = await supabase
      .from('business_cards')
      .select('*')
      .ilike('owner_email', cleanEmail)
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(rows)) {
      return rows.map(mapRowToCard);
    }
    if (error) {
      console.error('Error fetching client cards from Supabase:', error);
    }
  } catch (err) {
    console.error('Error fetching client cards from Supabase:', err);
  }
  return [];
}

export async function generateUniqueSlug(baseSlug: string, originalSlug?: string): Promise<string> {
  const cleanBase = slugify(baseSlug) || 'card';
  if (originalSlug && cleanBase === originalSlug) {
    return originalSlug;
  }

  const cards = await getCards();
  const existingSlugs = new Set(cards.map(c => c.slug));
  if (originalSlug) {
    existingSlugs.delete(originalSlug);
  }

  if (!existingSlugs.has(cleanBase)) {
    return cleanBase;
  }

  let counter = 2;
  while (existingSlugs.has(`${cleanBase}-${counter}`)) {
    counter++;
  }
  return `${cleanBase}-${counter}`;
}

async function processCardAssets(card: BusinessCard, targetSlug: string): Promise<BusinessCard> {
  let uploadedLogo = card.logo;
  if (uploadedLogo && (uploadedLogo.startsWith('data:') || uploadedLogo.startsWith('blob:'))) {
    uploadedLogo = await uploadBase64ToSupabaseStorage(uploadedLogo, `${targetSlug}-logo`);
  }

  let uploadedCover = card.cover_photo_url;
  if (uploadedCover && (uploadedCover.startsWith('data:') || uploadedCover.startsWith('blob:'))) {
    uploadedCover = await uploadBase64ToSupabaseStorage(uploadedCover, `${targetSlug}-cover`);
  }

  let uploadedPdf = card.menu_pdf;
  if (uploadedPdf && (uploadedPdf.startsWith('data:') || uploadedPdf.startsWith('blob:'))) {
    uploadedPdf = await uploadBase64ToSupabaseStorage(uploadedPdf, `${targetSlug}-menu`);
  }

  let uploadedBgImage = card.bg_image_url;
  if (uploadedBgImage && (uploadedBgImage.startsWith('data:') || uploadedBgImage.startsWith('blob:'))) {
    uploadedBgImage = await uploadBase64ToSupabaseStorage(uploadedBgImage, `${targetSlug}-bg-image`);
  }

  return {
    ...card,
    slug: targetSlug,
    logo: uploadedLogo,
    cover_photo_url: uploadedCover,
    menu_pdf: uploadedPdf,
    bg_image_url: uploadedBgImage,
    landline: card.landline || '',
    avatar_border_radius: card.avatar_border_radius ?? 50,
    address_type: card.address_type || 'address',
    google_maps: card.google_maps || ''
  };
}

async function performDatabaseOperation(row: any, originalSlug?: string) {
  let query = supabase.from('business_cards');
  let result;
  
  if (originalSlug) {
    result = await query.update(row).eq('slug', originalSlug);
  } else {
    result = await query.insert(row);
  }
  
  let { error: dbError } = result;

  // If a column doesn't exist in the database schema, progressively strip ONLY the missing columns that failed
  if (dbError && (dbError.code === 'PGRST204' || dbError.message?.includes('column'))) {
    const fallbackRow: any = { ...row };
    const errMsg = (dbError.message || '').toLowerCase();

    // Delete quick_action fields ONLY if the error explicitly names quick_action
    if (errMsg.includes('quick_action')) {
      delete fallbackRow.quick_action_1;
      delete fallbackRow.quick_action_2;
      delete fallbackRow.quick_action_3;
    }

    // Delete wifi_password ONLY if the error explicitly names wifi_password or wifi_label
    if (errMsg.includes('wifi_password') || errMsg.includes('wifi_label')) {
      delete fallbackRow.wifi_password;
      delete fallbackRow.wifi_label;
    }

    // Delete cover_photo_url ONLY if the error explicitly names cover_photo_url or cover_photo
    if (errMsg.includes('cover_photo')) {
      delete fallbackRow.cover_photo_url;
      delete fallbackRow.cover_photo;
    }

    // Delete bg_* columns if the database doesn't have these columns yet
    if (errMsg.includes('bg_') || errMsg.includes('background')) {
      delete fallbackRow.bg_type;
      delete fallbackRow.bg_niche;
      delete fallbackRow.bg_custom_niche;
      delete fallbackRow.bg_image_mode;
      delete fallbackRow.bg_image_url;
    }

    // Delete owner_email if the Part 1 SQL column migration hasn't been executed yet
    if (errMsg.includes('owner_email')) {
      delete fallbackRow.owner_email;
    }

    let retryQuery = supabase.from('business_cards');
    const { error: retryError } = originalSlug 
      ? await retryQuery.update(fallbackRow).eq('slug', originalSlug)
      : await retryQuery.insert(fallbackRow);
      
    if (!retryError) {
      dbError = null;
    } else {
      // Second attempt: if multiple columns are missing, strip only those indicated in retryError
      const minimalRow = { ...fallbackRow };
      const retryMsg = (retryError.message || '').toLowerCase();
      if (retryMsg.includes('quick_action')) {
        delete minimalRow.quick_action_1;
        delete minimalRow.quick_action_2;
        delete minimalRow.quick_action_3;
      }
      if (retryMsg.includes('wifi_password') || retryMsg.includes('wifi_label')) {
        delete minimalRow.wifi_password;
        delete minimalRow.wifi_label;
      }
      if (retryMsg.includes('cover_photo')) {
        delete minimalRow.cover_photo_url;
        delete minimalRow.cover_photo;
      }
      if (retryMsg.includes('bg_') || retryMsg.includes('background')) {
        delete minimalRow.bg_type;
        delete minimalRow.bg_niche;
        delete minimalRow.bg_custom_niche;
        delete minimalRow.bg_image_mode;
        delete minimalRow.bg_image_url;
      }
      if (retryMsg.includes('owner_email')) {
        delete minimalRow.owner_email;
      }

      const { error: minError } = originalSlug
        ? await supabase.from('business_cards').update(minimalRow).eq('slug', originalSlug)
        : await supabase.from('business_cards').insert(minimalRow);

      if (!minError) {
        dbError = null;
      } else {
        dbError = minError;
      }
    }
  }

  if (dbError) {
    console.error(`Supabase DB ${originalSlug ? 'Update' : 'Insert'} error:`, dbError);
  }
  
  return dbError;
}

export async function saveCard(newCard: BusinessCard): Promise<{ success: boolean; error?: string; finalSlug?: string }> {
  try {
    if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, error: 'Unauthorized: You must be logged in as an administrator to create cards.' };
      }
    }

    if (!newCard.slug || !/^[a-z0-9_-]{1,100}$/i.test(newCard.slug.trim())) {
      return { success: false, error: 'Invalid card URL identifier (slug). Use only letters, numbers, hyphens, and underscores (max 100 characters).' };
    }

    const uniqueSlug = await generateUniqueSlug(newCard.slug);
    const cardToSave = await processCardAssets(newCard, uniqueSlug);
    const row = mapCardToRow(cardToSave);
    
    const dbError = await performDatabaseOperation(row);

    if (dbError) {
      return { success: false, error: dbError.message || 'Network error or database failure. Please try again.' };
    }

    return { success: true, finalSlug: uniqueSlug };
  } catch (err: any) {
    console.error('Error saving card:', err);
    return { success: false, error: err?.message || 'Failed to save card.' };
  }
}

export async function updateCard(originalSlug: string, updatedCard: BusinessCard): Promise<{ success: boolean; error?: string; finalSlug?: string }> {
  try {
    if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, error: 'Unauthorized: You must be logged in to update cards.' };
      }
    }

    if (!originalSlug || !/^[a-z0-9_-]{1,100}$/i.test(originalSlug.trim())) {
      return { success: false, error: 'Invalid original slug identifier.' };
    }

    const targetSlug = await generateUniqueSlug(updatedCard.slug, originalSlug);
    const cardToUpdate = await processCardAssets(updatedCard, targetSlug);
    const row = mapCardToRow(cardToUpdate);
    
    const dbError = await performDatabaseOperation(row, originalSlug);

    if (dbError) {
      return { success: false, error: dbError.message || 'Network error or database failure. Please try again.' };
    }

    return { success: true, finalSlug: targetSlug };
  } catch (err: any) {
    console.error('Error updating card:', err);
    return { success: false, error: err?.message || 'Failed to update card.' };
  }
}

export async function deleteCard(slug: string): Promise<{ success: boolean; error?: string }> {
  try {
    if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, error: 'Unauthorized: You must be logged in as an administrator to delete cards.' };
      }
    }

    if (!slug || !/^[a-z0-9_-]{1,100}$/i.test(slug.trim())) {
      return { success: false, error: 'Invalid card slug identifier.' };
    }

    const { error: dbError } = await supabase
      .from('business_cards')
      .delete()
      .eq('slug', slug);

    if (dbError) {
      console.error('Supabase DB Delete error:', dbError);
      return { success: false, error: dbError.message || 'Failed to delete card.' };
    }

    return { success: true };
  } catch (err: any) {
    console.error('Error deleting card:', err);
    return { success: false, error: err?.message || 'Failed to delete card.' };
  }
}

const OWNER_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function assignCardOwnerEmail(
  slug: string,
  newOwnerEmail: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, error: 'Unauthorized: You must be logged in as an administrator.' };
      }
    }

    if (!slug || !/^[a-z0-9_-]{1,100}$/i.test(slug.trim())) {
      return { success: false, error: 'Invalid card slug identifier.' };
    }

    const cleanEmail = newOwnerEmail.trim().toLowerCase();
    if (cleanEmail && (!OWNER_EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 150)) {
      return { success: false, error: 'Please enter a valid client email address.' };
    }

    const existing = await getCardBySlug(slug);
    if (!existing) {
      return { success: false, error: 'Card not found.' };
    }

    const updatedCard: BusinessCard = {
      ...existing,
      owner_email: cleanEmail,
    };

    const row = mapCardToRow(updatedCard);
    const dbError = await performDatabaseOperation(row, slug);
    if (dbError) {
      return { success: false, error: dbError.message || 'Failed to update client email.' };
    }

    return { success: true };
  } catch (err: any) {
    console.error('Error assigning card owner email:', err);
    return { success: false, error: err?.message || 'Failed to assign client email.' };
  }
}

export async function transferOwnerEmail(
  oldOwnerEmail: string,
  newOwnerEmail: string
): Promise<{ success: boolean; updatedCount: number; error?: string }> {
  try {
    if (!AUTH_DISABLED_FOR_DEVELOPMENT) {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        return { success: false, updatedCount: 0, error: 'Unauthorized: You must be logged in as an administrator.' };
      }
    }

    const cleanOld = oldOwnerEmail.trim().toLowerCase();
    const cleanNew = newOwnerEmail.trim().toLowerCase();

    if (!cleanOld) {
      return { success: false, updatedCount: 0, error: 'Original client email is missing.' };
    }
    if (cleanNew && (!OWNER_EMAIL_REGEX.test(cleanNew) || cleanNew.length > 150)) {
      return { success: false, updatedCount: 0, error: 'Please enter a valid new client email address.' };
    }
    if (cleanOld === cleanNew) {
      return { success: false, updatedCount: 0, error: 'The new email must be different from the current email.' };
    }

    const allCards = await getCards();
    const matchingCards = allCards.filter(
      (c) => (c.owner_email || '').trim().toLowerCase() === cleanOld
    );

    if (matchingCards.length === 0) {
      return { success: true, updatedCount: 0 };
    }

    let updatedCount = 0;
    for (const card of matchingCards) {
      const row = mapCardToRow({ ...card, owner_email: cleanNew });
      const dbError = await performDatabaseOperation(row, card.slug);
      if (dbError) {
        return {
          success: false,
          updatedCount,
          error: dbError.message || `Failed while updating card "${card.name}".`,
        };
      }
      updatedCount++;
    }

    return { success: true, updatedCount };
  } catch (err: any) {
    console.error('Error transferring client email:', err);
    return { success: false, updatedCount: 0, error: err?.message || 'Failed to transfer client email.' };
  }
}

export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}
