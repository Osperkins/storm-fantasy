/**
 * Map backend error codes (returned in HTTPException.detail) to
 * human-readable Russian strings. Falls back to the raw code if
 * there's no translation (so new backend codes don't silently break UI).
 */
const ERROR_MESSAGES: Record<string, string> = {
  invalid_credentials:       'Неверный никнейм или пароль',
  nickname_taken:            'Никнейм уже занят',
  invalid_registration_code: 'Неверный код регистрации',
  invalid_token:             'Неверный токен сброса пароля',
  user_not_found:            'Пользователь не найден',
  cannot_delete_admin:       'Нельзя удалить администратора',
  player_not_found:          'Игрок не найден',
  players_not_found:         'Некоторые игроки не найдены',
  roster_locked_admin:       'Приём ростеров заблокирован администратором',
  roster_locked_day:         'Приём ростеров на этот день завершён',
  event_roll_locked_day:     'Бросок событий на этот день завершён',
  actual_results_not_set:    'Фактические результаты не заданы — сначала сохрани их',
  actual_results_empty:      'Фактические результаты пустые — заполни их перед расчётом',
}

export function translateError(code: string): string {
  return ERROR_MESSAGES[code] ?? code
}
