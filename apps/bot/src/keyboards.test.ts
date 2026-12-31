import { describe, it, expect } from 'vitest';
import {
  getMainInlineMenu,
  getNavigationButtons,
  getCategoriesMenu,
  getYearsMenu,
  getDogSelectionKeyboard,
  getDoninoMenu,
  getJudgesMenu,
  getJudgesKeyboard,
  getRatingKeyboard,
  getCalendarKeyboard,
  getDogCardKeyboard,
  getFavoritesKeyboard,
  getCalendar2027Keyboard,
  getCalendarChangelogKeyboard,
} from './keyboards';

describe('Keyboards', () => {
  describe('getMainInlineMenu', () => {
    it('should return main menu keyboard with favorites', () => {
      const keyboard = getMainInlineMenu();
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      expect(inlineKeyboard.length).toBeGreaterThan(0);
      const callbacks = inlineKeyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : null));
      expect(callbacks).toContain('favorites');
      // search_dog moved to bottom reply keyboard
    });
  });

  describe('getNavigationButtons', () => {
    it('should return navigation buttons', () => {
      const keyboard = getNavigationButtons('back');
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      expect(inlineKeyboard.length).toBe(1);
      expect(inlineKeyboard[0].length).toBe(1);
      expect(inlineKeyboard[0][0].text).toContain('Назад');
    });
  });

  describe('getCategoriesMenu', () => {
    it('should return categories menu', () => {
      const keyboard = getCategoriesMenu();
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      expect(inlineKeyboard.length).toBeGreaterThan(0);
    });
  });

  describe('getYearsMenu', () => {
    it('should return years menu with all years option', () => {
      const keyboard = getYearsMenu('rating');
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      // First row should have "Все года" button
      expect(inlineKeyboard[0][0].text).toBe('Все года');
    });

    it('should include years from current year back to 2015', () => {
      const keyboard = getYearsMenu('rating_score', true);
      const inlineKeyboard = keyboard.inline_keyboard;
      const currentYear = new Date().getFullYear();

      // Count year buttons (excluding navigation row and 'Все года')
      let yearCount = 0;
      for (const row of inlineKeyboard) {
        for (const button of row) {
          if ('callback_data' in button && typeof button.callback_data === 'string' && /_\d{4}_0$/.test(button.callback_data)) {
            yearCount++;
          }
        }
      }

      expect(yearCount).toBe(currentYear - 2015 + 1);
    });

    it('should emit rating_shows_{year} for show rankings', () => {
      const year = new Date().getFullYear().toString();
      const keyboard = getYearsMenu('rating_shows', false);
      const callbacks = keyboard.inline_keyboard.flat()
        .map((b) => ('callback_data' in b ? b.callback_data : null))
        .filter(Boolean);
      expect(callbacks).toContain(`rating_shows_${year}`);
      expect(callbacks.some((c) => typeof c === 'string' && c.startsWith('shows_') && !c.startsWith('rating_shows_'))).toBe(false);
    });
  });

  describe('getDogCardKeyboard', () => {
    it('should use add_favorite and profile site URL matching handlers', () => {
      const keyboard = getDogCardKeyboard('123');
      const buttons = keyboard.inline_keyboard.flat();
      const favorite = buttons.find((b) => 'callback_data' in b && b.callback_data === 'add_favorite:123');
      const site = buttons.find(
        (b) =>
          ('web_app' in b && (b as any).web_app?.url === 'https://coursing-stats.ru/dog/123/') ||
          ('url' in b && b.url === 'https://coursing-stats.ru/dog/123/')
      );
      expect(favorite).toBeDefined();
      expect(favorite && 'text' in favorite ? favorite.text : null).toBe('☆ В избранное');
      expect(site).toBeDefined();
      expect(site && 'text' in site ? site.text : null).toBe('🌐 Профиль на сайте');
      expect(buttons.some((b) => 'callback_data' in b && b.callback_data === 'compare_start_123')).toBe(true);
      expect(buttons.some((b) => 'callback_data' in b && b.callback_data === 'main_menu')).toBe(true);
    });

    it('shows favorite state when already saved', () => {
      const keyboard = getDogCardKeyboard('123', 'main_menu', { isFavorite: true });
      const buttons = keyboard.inline_keyboard.flat();
      const favorite = buttons.find((b) => 'callback_data' in b && b.callback_data === 'remove_favorite:123');
      expect(favorite).toBeDefined();
      expect(favorite && 'text' in favorite ? favorite.text : null).toBe('⭐ В избранном');
    });
  });

  describe('getFavoritesKeyboard', () => {
    it('emits dog:{id} callbacks for each favorite', () => {
      const keyboard = getFavoritesKeyboard([
        { id: 10, name_lat: 'A' },
        { id: 20, name_ru: 'B' },
      ]);
      const callbacks = keyboard.inline_keyboard.flat()
        .map((b) => ('callback_data' in b ? b.callback_data : null));
      expect(callbacks).toContain('dog:10');
      expect(callbacks).toContain('dog:20');
    });
  });

  describe('site links on list keyboards', () => {
    it('calendar competitions has site URL', () => {
      const currentYear = new Date().getFullYear();
      const keyboard = getCalendarKeyboard(0, false, 'all');
      const urls = keyboard.inline_keyboard.flat().map((b) => ('url' in b ? b.url : null));
      expect(urls).toContain(`https://coursing-stats.ru/competitions/archive/${currentYear}/`);
    });

    it('judges shows has site URL', () => {
      const currentYear = new Date().getFullYear();
      const keyboard = getJudgesKeyboard('shows');
      const urls = keyboard.inline_keyboard.flat().map((b) => ('url' in b ? b.url : null));
      expect(urls).toContain(`https://coursing-stats.ru/shows/judges/${currentYear}/`);
    });
  });

  describe('getDogSelectionKeyboard', () => {
    it('should return keyboard with dog selection buttons', () => {
      const dogs = [
        { id: 1, name_ru: 'Dog1' },
        { id: 2, name_ru: 'Dog2' },
        { id: 3, name_ru: 'Dog3' },
        { id: 4, name_ru: 'Dog4' },
        { id: 5, name_ru: 'Dog5' },
      ] as any;
      const keyboard = getDogSelectionKeyboard(dogs);
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      // Should have 5 dog rows + cancel row
      expect(inlineKeyboard.length).toBe(6);
      expect(inlineKeyboard[0][0].text).toBe('1. Dog1');
    });

    it('should have cancel button', () => {
      const dogs = [{ id: 1, name: 'Dog1' }];
      const keyboard = getDogSelectionKeyboard(dogs);
      const inlineKeyboard = keyboard.inline_keyboard;
      const lastRow = inlineKeyboard[inlineKeyboard.length - 1];
      expect(lastRow[0].text).toContain('Отмена');
      if ('callback_data' in lastRow[0]) {
        expect(lastRow[0].callback_data).toBe('cancel_search');
      }
    });
  });

  describe('getDoninoMenu', () => {
    it('should return donino menu', () => {
      const keyboard = getDoninoMenu();
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      expect(inlineKeyboard.length).toBe(2);
    });
  });

  describe('getJudgesMenu', () => {
    it('should return judges menu', () => {
      const keyboard = getJudgesMenu();
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();
      expect(inlineKeyboard.length).toBe(2);
    });
  });

  describe('getRatingKeyboard', () => {
    it('should return rating keyboard with pagination', () => {
      const keyboard = getRatingKeyboard('coursing', 'score', '2026', '0');
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      // Check pagination button
      const allButtons = inlineKeyboard.flat();
      const paginationButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'rating_coursing_score_2026_5');
      expect(paginationButton).toBeDefined();
      if (paginationButton && 'callback_data' in paginationButton) {
        expect(paginationButton.text).toBe('Ещё 5 »');
      }
    });

    it('should show back button when offset is not 0', () => {
      const keyboard = getRatingKeyboard('coursing', 'score', '2026', '5');
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      const allButtons = inlineKeyboard.flat();
      const paginationButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'rating_coursing_score_2026_0');
      expect(paginationButton).toBeDefined();
      if (paginationButton && 'callback_data' in paginationButton) {
        expect(paginationButton.text).toBe('« Назад');
      }
    });

    it('should toggle category', () => {
      const keyboard = getRatingKeyboard('coursing', 'score', '2026', '0');
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      const allButtons = inlineKeyboard.flat();
      const toggleButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'rating_coursing_placement_2026');
      expect(toggleButton).toBeDefined();
      if (toggleButton && 'callback_data' in toggleButton) {
        expect(toggleButton.text).toBe('Медали');
      }
      const eloButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'rating_coursing_elo_2026');
      expect(eloButton).toBeDefined();
      const backButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'competitions_menu');
      expect(backButton).toBeDefined();
    });
  });

  describe('getCalendarKeyboard', () => {
    it('should return calendar keyboard with pagination', () => {
      const keyboard = getCalendarKeyboard('0');
      expect(keyboard).toBeDefined();
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      // Check pagination button
      const allButtons = inlineKeyboard.flat();
      const paginationButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'cal_page_10_all');
      expect(paginationButton).toBeDefined();
      if (paginationButton && 'callback_data' in paginationButton) {
        expect(paginationButton.text).toBe('Ещё 10 »');
      }
    });

    it('should show back button when offset is not 0', () => {
      const keyboard = getCalendarKeyboard('10');
      const inlineKeyboard = keyboard.inline_keyboard;
      expect(inlineKeyboard).toBeDefined();

      const allButtons = inlineKeyboard.flat();
      const paginationButton = allButtons.find(btn => 'callback_data' in btn && btn.callback_data === 'cal_page_0_all');
      expect(paginationButton).toBeDefined();
      if (paginationButton && 'callback_data' in paginationButton) {
        expect(paginationButton.text).toBe('« Назад');
      }
    });
  });

  describe('getCalendar2027Keyboard', () => {
    it('shows subscribe button when not subscribed', () => {
      const keyboard = getCalendar2027Keyboard(false, 0, 42, 'all');
      const callbacks = keyboard.inline_keyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : null));
      const texts = keyboard.inline_keyboard.flat().map((b) => b.text);
      expect(callbacks).toContain('filter_2027_all');
      expect(callbacks).toContain('filter_2027_coursing');
      expect(callbacks).toContain('filter_2027_racing');
      expect(callbacks).toContain('cal_sub_toggle_2027_0_all');
      expect(texts.some((t) => t.includes('Подписаться'))).toBe(true);
      expect(callbacks).toContain('cal_changelog_2027');
      expect(callbacks).toContain('competitions_menu');
    });

    it('shows unsubscribe button when subscribed', () => {
      const keyboard = getCalendar2027Keyboard(true, 0, 42, 'coursing');
      const texts = keyboard.inline_keyboard.flat().map((b) => b.text);
      expect(texts.some((t) => t.includes('Отписаться'))).toBe(true);
    });

    it('includes pagination buttons when total > 10', () => {
      const keyboard = getCalendar2027Keyboard(false, 0, 42, 'all');
      const callbacks = keyboard.inline_keyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : null));
      expect(callbacks).toContain('cal_2027_page_10_all');
    });

    it('includes bidirectional pagination when offset > 0', () => {
      const keyboard = getCalendar2027Keyboard(false, 10, 42, 'coursing');
      const callbacks = keyboard.inline_keyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : null));
      expect(callbacks).toContain('cal_2027_page_0_coursing');
      expect(callbacks).toContain('cal_2027_page_20_coursing');
    });
  });

  describe('getCalendarChangelogKeyboard', () => {
    it('provides back button to 2027 calendar and web link', () => {
      const keyboard = getCalendarChangelogKeyboard();
      const callbacks = keyboard.inline_keyboard.flat().map((b) => ('callback_data' in b ? b.callback_data : null));
      const urls = keyboard.inline_keyboard.flat().map((b) => ('url' in b ? b.url : null));
      expect(callbacks).toContain('calendar_2027');
      expect(urls).toContain('https://coursing-stats.ru/competitions/archive/2027/');
    });
  });
});

