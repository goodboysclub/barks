import { FLAG, FLAGS } from '../brand/flags.ts';
import { LOGO, logoOutlines } from '../brand/logo.ts';
import { COLORS, TAG_TALL, fitStamp, plate, punched, ring } from '../brand/tag.ts';
import { upper, type Lang } from '../i18n/lang.ts';
import { SITE_HOST } from '../links.ts';
import { ROOM, STRIKE, badgeOf, type Badge } from './badge.ts';
import type { BarksResult } from './text.ts';

export const CARD = { width: 1080, height: 1350 } as const;

/** Latin first, then the condensed face that covers Greek and Cyrillic, then whatever the device has for Chinese and Japanese. */
export const STAMP_FONT = '"Barlow Condensed", "Roboto Condensed", "Arial Narrow", "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Yu Gothic", "Noto Sans CJK SC", sans-serif';
export const BODY_FONT = '"IBM Plex Sans", system-ui, "PingFang SC", "Hiragino Sans", "Microsoft YaHei", "Yu Gothic", sans-serif';

function fitFont(ctx: CanvasRenderingContext2D, text: string, weight: number, family: string, max: number, room: number) {
  let size = max;
  ctx.font = `${weight} ${size}px ${family}`;
  const width = ctx.measureText(text).width;
  if (width > room) size = Math.floor((size * room) / width);
  ctx.font = `${weight} ${size}px ${family}`;
}

/** Draws the one picture there is to post: the badge. Runs entirely on the device. */
export async function drawCard(result: BarksResult, name: string, spoken: readonly Lang[]): Promise<Blob> {
  const badge = badgeOf(result, name, spoken);
  const stamped = [...badge.stamps.map((stamp) => stamp.text), badge.strike?.text ?? ''].join(' ');
  const [logo] = await Promise.all([
    logoOutlines().catch(() => null),
    document.fonts.load(`700 80px ${STAMP_FONT}`, stamped),
    document.fonts.load(`600 40px ${BODY_FONT}`, SITE_HOST),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = CARD.width;
  canvas.height = CARD.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No canvas');
  const mid = CARD.width / 2;

  ctx.fillStyle = COLORS.page;
  ctx.fillRect(0, 0, CARD.width, CARD.height);

  // The collar runs off both edges: the badge hangs from it.
  ctx.fillStyle = COLORS.recess;
  ctx.fillRect(0, 84, CARD.width, 124);
  ctx.fillStyle = COLORS.strap;
  ctx.fillRect(0, 76, CARD.width, 120);
  ctx.fillStyle = COLORS.strapEdge;
  ctx.fillRect(0, 76, CARD.width, 3);
  ctx.fillRect(0, 193, CARD.width, 3);

  drawBadge(ctx, badge, mid);

  // The Good Boys Club label: black on green, as the boutique prints it.
  ctx.fillStyle = COLORS.success;
  ctx.fillRect(0, 1240, CARD.width, 110);
  ctx.fillStyle = LOGO.ink;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  let left = 56;
  if (logo) {
    const scale = 50 / LOGO.height;
    ctx.save();
    ctx.translate(left, 1270);
    ctx.scale(scale, scale);
    for (const outline of logo) ctx.fill(new Path2D(outline), 'evenodd');
    ctx.restore();
    left += LOGO.width * scale + 22;
  } else {
    ctx.font = `700 58px ${STAMP_FONT}`;
    ctx.fillText(upper(LOGO.name, 'en'), left, 1316);
    left += ctx.measureText(upper(LOGO.name, 'en')).width + 22;
  }
  left += 18;
  ctx.textAlign = 'right';
  fitFont(ctx, SITE_HOST, 600, BODY_FONT, 36, CARD.width - 56 - left);
  ctx.fillText(SITE_HOST, CARD.width - 56, 1312);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/png');
  });
}

function drawBadge(ctx: CanvasRenderingContext2D, badge: Badge, mid: number) {
  const tag = TAG_TALL;
  const scale = 3.55;
  const loop = ring(tag);
  ctx.save();
  ctx.translate(mid, 196);
  ctx.rotate((-3 * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.translate(-tag.hole.x, -(loop.cy - loop.radius) - 12);

  ctx.lineWidth = 5;
  ctx.strokeStyle = COLORS.metalEdge;
  ctx.stroke(new Path2D(loop.loop));

  ctx.save();
  ctx.translate(0, 5);
  ctx.fillStyle = COLORS.metalEdge;
  ctx.fill(new Path2D(punched(tag)), 'evenodd');
  ctx.restore();
  ctx.fillStyle = badge.polished ? COLORS.metalBright : COLORS.metal;
  ctx.fill(new Path2D(punched(tag)), 'evenodd');
  ctx.lineWidth = 1.4;
  ctx.strokeStyle = COLORS.metalEdge;
  ctx.stroke(new Path2D(plate(tag, 8)));

  ctx.lineWidth = 5;
  ctx.strokeStyle = COLORS.metalEdge;
  ctx.stroke(new Path2D(loop.front));

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  for (const { text, y, max } of badge.stamps) {
    ctx.font = `700 ${fitStamp(text, max, ROOM.width)}px ${STAMP_FONT}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(text, tag.width / 2, y + 1.2);
    ctx.fillStyle = COLORS.page;
    ctx.fillText(text, tag.width / 2, y);
  }

  for (const { lang, x, y, width } of badge.flags) {
    const size = width / FLAG.width;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.beginPath();
    ctx.rect(0, 0, FLAG.width, FLAG.height);
    ctx.clip();
    for (const shape of FLAGS[lang]) {
      const path = new Path2D(shape.d);
      if (shape.fill) {
        ctx.fillStyle = shape.fill;
        ctx.fill(path);
      }
      if (shape.stroke) {
        ctx.strokeStyle = shape.stroke;
        ctx.lineWidth = shape.width ?? 1;
        ctx.stroke(path);
      }
    }
    ctx.restore();
    ctx.strokeStyle = COLORS.metalEdge;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(x, y, width, (width * FLAG.height) / FLAG.width);
  }

  if (badge.strike) {
    ctx.fillStyle = COLORS.page;
    ctx.fillRect(ROOM.left, STRIKE.top, ROOM.width, STRIKE.height);
    ctx.font = `700 ${fitStamp(badge.strike.text, 23, ROOM.width - 10)}px ${STAMP_FONT}`;
    ctx.fillStyle = badge.strike.good ? COLORS.success : COLORS.ink;
    ctx.fillText(badge.strike.text, tag.width / 2, STRIKE.baseline);
  }
  ctx.restore();
}
