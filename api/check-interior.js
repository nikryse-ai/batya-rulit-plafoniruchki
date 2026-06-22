import { createOrder, searchPart } from '../lib/tadam.js';

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/i;

// Поисковые запросы — подбери под реальные результаты Tadam для своих авто
const QUERIES = {
  handle: 'ручка двери',
  lamp:   'плафон освещения салона'
};

export default async function handler(req, res) {
  const { vin } = req.body ?? {};

  if (!vin || !VIN_RE.test(vin)) {
    return res.json({
      found: false,
      message: 'Некорректный VIN. Проверьте — 17 латинских символов без букв I, O, Q.'
    });
  }

  try {
    // Один order на один VIN, потом два параллельных поиска
    const orderId = await createOrder(vin);

    const [handleResults, lampResults] = await Promise.all([
      searchPart(orderId, QUERIES.handle),
      searchPart(orderId, QUERIES.lamp)
    ]);

    const handle = handleResults[0] ?? null;
    const lamp   = lampResults[0]   ?? null;

    // Если вообще ничего не нашли
    if (!handle && !lamp) {
      return res.json({
        found: false,
        message: 'Детали салона для этого автомобиля не найдены в каталоге производителя.'
      });
    }

    return res.json({
      found: true,
      handle: handle
        ? { oem: handle.oem, oem_vendor: handle.oem_vendor, part_name: handle.part_name }
        : { found: false, message: 'Ручка двери не найдена в каталоге.' },
      lamp: lamp
        ? { oem: lamp.oem, oem_vendor: lamp.oem_vendor, part_name: lamp.part_name }
        : { found: false, message: 'Плафон освещения не найден в каталоге.' },
      message: buildMessage(handle, lamp)
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({
      found: false,
      message: 'Технический сбой. Попробуйте позже или напишите нам напрямую.'
    });
  }
}

function buildMessage(handle, lamp) {
  const parts = [];
  if (handle) parts.push(`Ручка двери: ${handle.oem} (${handle.oem_vendor}) — ${handle.part_name}`);
  if (lamp)   parts.push(`Плафон: ${lamp.oem} (${lamp.oem_vendor}) — ${lamp.part_name}`);
  return parts.join('\n');
}
