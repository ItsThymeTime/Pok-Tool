/** Read and write the app's default save store in tests (the memory store under jsdom). */
import { defaultSaveStore } from '../save/store';
import { emptySave, saveSchema, type SaveData } from '../save/types';

/** Put a save in the default store before rendering; missing fields come from an empty save. */
export function seedSave(data: Partial<SaveData>): void {
  // The memory store writes synchronously, so the save is there for the first render.
  void defaultSaveStore().save({ ...emptySave(), ...data });
}

/** The save as currently stored. Throws if nothing has been saved or it doesn't validate. */
export async function readSave(): Promise<SaveData> {
  const raw = await defaultSaveStore().load();
  if (raw === undefined) throw new Error('Nothing has been saved yet');
  return saveSchema.parse(raw);
}
