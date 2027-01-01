import { Schema, model } from 'mongoose';
import { formatPlate, isWilayaCode, type MemberPlate } from '@work/types/wilayas';
import { UserModel } from '../auth/auth.model';
import { HttpError } from '../../middleware/error';

/** Next serial for each wilaya and year, like the registration office keeps. */
const RegisterSchema = new Schema({ _id: String, serial: { type: Number, default: 0 } }, { versionKey: false });
const RegisterModel = model('PlateRegister', RegisterSchema);

/** On real plates the first digit is the vehicle category (1: private car), then the year. */
const seriesFor = (date: Date) => `1${String(date.getUTCFullYear()).slice(-2)}`;

export const plateService = {
  /**
   * Issues the member's plate. A plate is issued once and kept: asking again
   * returns the same one. Serials come from an atomic counter, so two people
   * registering at the same instant never share a number.
   */
  async claim(userId: string, wilaya: string): Promise<{ plate: MemberPlate; issued: boolean }> {
    if (!isWilayaCode(wilaya)) throw new HttpError(400, 'VALIDATION', 'Unknown wilaya');
    const user = await UserModel.findById(userId).select('plate').lean();
    if (!user) throw new HttpError(404, 'NOT_FOUND', 'User');
    if (user.plate) return { plate: user.plate, issued: false };

    const series = seriesFor(new Date());
    const register = await RegisterModel.findByIdAndUpdate(
      `${series}-${wilaya}`,
      { $inc: { serial: 1 } },
      { upsert: true, returnDocument: 'after' }
    ).lean();
    const plate: MemberPlate = { serial: register!.serial!, series, wilaya };
    const updated = await UserModel.findOneAndUpdate(
      { _id: userId, plate: null },
      { $set: { plate } },
      { returnDocument: 'after' }
    )
      .select('plate')
      .lean();
    if (updated?.plate) return { plate: updated.plate, issued: true };

    // A second request won the race: the plate it stored is the valid one.
    const winner = await UserModel.findById(userId).select('plate').lean();
    return { plate: winner!.plate!, issued: false };
  },

  /** Looks a member up by plate, "00042 126 31" or "00042-126-31". */
  async lookup(text: string) {
    const match = /^(\d{1,6})[\s-](\d{3})[\s-](\d{2})$/.exec(text.trim());
    if (!match) throw new HttpError(400, 'VALIDATION', 'Not a plate number');
    const user = await UserModel.findOne({
      'plate.serial': Number(match[1]),
      'plate.series': match[2],
      'plate.wilaya': match[3]
    })
      .select('handle name avatar headline role plate')
      .lean();
    if (!user) throw new HttpError(404, 'NOT_FOUND', 'Plate');
    return { ...user, id: String(user._id), number: formatPlate(user.plate!) };
  }
};
