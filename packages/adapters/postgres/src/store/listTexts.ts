/** A list comes as one text of JSON, because each driver writes an array in its own way. `place` is the number of its value. */
export const listTexts = (place: number) =>
  `array(select json_array_elements_text($${place}::text::json))`;
