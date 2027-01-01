import { Schema, model } from 'mongoose';

const ConversationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    messages: [
      {
        _id: false,
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        /** A fixed reply of the site, not written by a model. */
        scripted: Boolean
      }
    ]
  },
  { timestamps: true }
);
ConversationSchema.index({ userId: 1, updatedAt: -1 });

export const ConversationModel = model('AiConversation', ConversationSchema);
