import { client } from './cloud.js';
export function socialError(error) {
  if (['42P01','42883','PGRST202','PGRST205'].includes(error.code)) return 'Sosyal özellikler henüz kurulmamış. Site yöneticisi supabase/social.sql dosyasını çalıştırmalı.';
  return error.message || 'Bağlantı kurulamadı. Tekrar dene.';
}
async function rpc(name, args) {
  const c = await client();
  const {data, error} = await c.rpc(name, args);
  if (error && ['PGRST202','42883','42703'].includes(error.code) && ['wordshift_delete_message','wordshift_clear_chat','wordshift_send_gif'].includes(name))
    throw Error('Sohbet güncellemesi gerekli. Site yöneticisi güncel supabase/chat-media.sql dosyasını çalıştırmalı.');
  if (error?.code==='42703' && /\bread_at\b/.test(error.message) &&
      ['wordshift_message_thread','wordshift_unread_count','wordshift_mark_read'].includes(name))
    throw Error('Mesajların okunma alanı eksik. Site yöneticisi Supabase SQL Editor’da güncel supabase/chat-media.sql dosyasını çalıştırmalı.');
  if (error?.code==='42501'&&['wordshift_user_profile','wordshift_leaderboard'].includes(name))
    throw Error('Herkese açık okuma izni eksik. Site yöneticisi Supabase SQL Editor’da güncel supabase/admin-badge.sql dosyasını çalıştırmalı.');
  if (error && ['wordshift_send_image','wordshift_message_image'].includes(name) && ['PGRST202','42883','42P01'].includes(error.code))
    throw Error('Görsel mesajlar henüz kurulmamış. Site yöneticisi chat-media.sql dosyasını çalıştırmalı.');
  if (error && ['PGRST202','42883','42P01'].includes(error.code) && ['wordshift_contacts','wordshift_send_message','wordshift_message_thread','wordshift_conversations','wordshift_can_message','wordshift_unread_count','wordshift_mark_read'].includes(name))
    throw Error('Arkadaşlar ve mesajlar henüz kurulmamış. Site yöneticisi friends-messages.sql dosyasını çalıştırmalı.');
  if (error) throw Error(socialError(error));
  return data;
}
export const leaderboard = async (scope, city, offset = 0) => (await rpc('wordshift_leaderboard_with_streak', {scope, city_filter: city || '', page_offset: offset})) || [];
export const myRank = (scope, city) => rpc('wordshift_my_rank', {scope, city_filter: city || ''});
export const userProfile = async id => (await rpc('wordshift_user_profile_with_streak', {target: id}))?.[0] || null;
export const followList = async (id, kind, offset = 0) => (await rpc('wordshift_follow_list', {target: id, kind, page_offset: offset})) || [];
export const searchUsers = async (query, offset = 0) => (await rpc('wordshift_search_users', {query_text: query.trim().slice(0, 35), page_offset: offset})) || [];
export const follow = id => rpc('wordshift_follow', {target: id});
export const unfollow = id => rpc('wordshift_unfollow', {target: id});

export const contacts = (friendsOnly, query = '', offset = 0) => rpc('wordshift_contacts', {friends_only: friendsOnly, search_name: query, page_offset: offset});
export const conversations = offset => rpc('wordshift_conversations', {page_offset: offset});
export const messageThread = (peer, before = null) => rpc('wordshift_message_thread', {peer, before_id: before});
export const sendMessage = (peer, body, requestKey) => rpc('wordshift_send_message', {peer, message_body: body, request_key: requestKey});
export const canMessage = peer => rpc('wordshift_can_message', {peer});
export const unreadSenders = () => rpc('wordshift_unread_senders', {});
export const unreadCount = () => rpc('wordshift_unread_count', {});
export const markRead = (peer, ids) => rpc('wordshift_mark_read', {peer, message_ids: ids});

export async function profilePhotos(ids) {
  const c = await client();
  const {data, error} = await c.from('wordshift_profiles').select('user_id,avatar').in('user_id', ids);
  if (error) throw Error(socialError(error));
  return data || [];
}

export const sendChatImage = (peer, body, key, base64) => rpc('wordshift_send_image', {peer, message_body: body, request_key: key, image_base64: base64});
export const readChatImage = id => rpc('wordshift_message_image', {message_key: id});

export const sendCatalogGif = (peer,body,key,gif,path) => rpc('wordshift_send_gif',{peer,message_body:body,request_key:key,gif_id:gif,...(path ? {media_path:path} : {})});
export const deleteChatMessage = (id,everyone) => rpc('wordshift_delete_message',{message_key:id,for_everyone:everyone});
export const clearChat = peer => rpc('wordshift_clear_chat',{peer});
