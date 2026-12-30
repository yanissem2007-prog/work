import { formatPlate, type MemberPlate } from '@/lib/wilayas';

const W = 2000;
const H = 460;

/** Draws the plate at print size and saves it as a PNG, using the page's own sign face. */
export async function downloadPlate(plate: MemberPlate): Promise<void> {
  const family = getComputedStyle(document.documentElement).getPropertyValue('--font-sign').trim() || 'sans-serif';
  await document.fonts.load(`700 400px ${family}`);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('Canvas unavailable');

  c.fillStyle = '#14161a';
  c.beginPath();
  c.roundRect(0, 0, W, H, 48);
  c.fill();
  c.fillStyle = '#ffcb05';
  c.beginPath();
  c.roundRect(24, 24, W - 48, H - 48, 28);
  c.fill();

  c.fillStyle = '#14161a';
  c.font = `700 400px ${family}`;
  c.textBaseline = 'middle';
  const [serial, series, wilaya] = formatPlate(plate).split(' ');
  const y = H / 2 + 14;
  c.textAlign = 'left';
  c.fillText(serial, 90, y);
  c.textAlign = 'right';
  c.fillText(wilaya, W - 90, y);
  const left = 90 + c.measureText(serial).width;
  const right = W - 90 - c.measureText(wilaya).width;
  c.textAlign = 'center';
  c.fillText(series, (left + right) / 2, y);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not draw the plate');
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), {
    href: url,
    download: `WORK-${formatPlate(plate).replace(/ /g, '-')}.png`
  });
  link.click();
  URL.revokeObjectURL(url);
}
