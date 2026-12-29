import { InlineKeyboard, Keyboard } from 'grammy';
import { unicodeIcons } from './icons';

export function getPersistentReplyKeyboard(): Keyboard {
  return new Keyboard()
    .text('🏠 Главное меню')
    .text('🔍 Поиск собаки')
    .resized()
    .persistent()
    .placeholder('Выберите действие или введите кличку...');
}

export function getMainInlineMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text(`${unicodeIcons.calendar} Соревнования`, 'competitions_menu')
    .text(`${unicodeIcons.shows} Выставки`, 'shows_menu')
    .row()
    .text(`${unicodeIcons.donino} Донино`, 'donino_records')
    .text(`${unicodeIcons.favorites} Избранное`, 'favorites')
    .row()
    .text(`${unicodeIcons.tracker} Заявки РКФ`, 'tracker_menu')
    .text(`${unicodeIcons.book} Справка`, 'guide_menu')
    .row()
    .webApp('🌐 Открыть сайт', 'https://coursing-stats.ru/');
}

export function getBackButton(): InlineKeyboard {
  return new InlineKeyboard().text(`${unicodeIcons.back} Назад`, 'back');
}

export function getCompetitionsMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text(`${unicodeIcons.calendar} Архив соревнований`, 'calendar')
    .text('📅 Сезон 2027', 'calendar_2027')
    .row()
    .text(`${unicodeIcons.ratings} Рейтинги`, 'ratings')
    .text(`${unicodeIcons.judges} Судьи`, 'judges')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}

export function getShowsMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text(`${unicodeIcons.calendar} Архив выставок`, 'shows_calendar')
    .text(`${unicodeIcons.ratings} Рейтинги`, 'rating_shows_years')
    .row()
    .text(`${unicodeIcons.judges} Судьи`, 'judges_show')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}

export function getGuideMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🏆 Соревнования', 'guide_titles')
    .text('🏅 Выставки', 'guide_shows')
    .row()
    .text('⏱ Скорость и Донино', 'guide_donino')
    .text('📊 Рейтинг сайта', 'guide_rating')
    .row()
    .text('📋 Протоколы', 'guide_protocol')
    .text('ℹ️ О проекте', 'guide_site')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}

export function getNavigationButtons(backCallback: string, _homeCallback?: string): InlineKeyboard {
  return new InlineKeyboard().text(`${unicodeIcons.back} Назад`, backCallback);
}

export function getCategoriesMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text(`${unicodeIcons.ratings} По очкам`, 'rating_score')
    .text(`${unicodeIcons.ratings} По местам`, 'rating_placement')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'competitions_menu');
}

export function getYearsMenu(category: string, includeAllYears: boolean = true): InlineKeyboard {
  const keyboard = new InlineKeyboard();
  const currentYear = new Date().getFullYear();
  const years: string[] = [];

  if (!category.startsWith('rating_shows') && includeAllYears) {
    const discipline = category
      .replace('rating_', '')
      .replace('_score', '')
      .replace('_placement', '')
      .replace('_elo', '');
    let actualCategory = 'placement';
    if (category.includes('_score')) actualCategory = 'score';
    else if (category.includes('_elo')) actualCategory = 'elo';
    keyboard.text('Все года', `rating_${discipline}_${actualCategory}_all`);
  }

  for (let year = currentYear; year >= 2015; year--) {
    years.push(year.toString());
  }

  years.forEach((year, index) => {
    if (index % 3 === 0 && index > 0) {
      keyboard.row();
    }
    if (category.startsWith('rating_shows')) {
      keyboard.text(year, `rating_shows_${year}`);
    } else {
      keyboard.text(year, `${category}_${year}_0`);
    }
  });

  keyboard.row();
  keyboard.text(`${unicodeIcons.back} Назад`, category.startsWith('rating_shows') ? 'rating_shows' : 'ratings');
  return keyboard;
}

export function getDoninoMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text('Курсинг (км/ч)', 'donino_speed')
    .text('Рейсинг 350 м', 'donino_coursing')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}

export function getJudgesMenu(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🏆 Судьи соревнований', 'judges_competition')
    .text('🏅 Судьи выставок', 'judges_show')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}

export function getCompareKeyboard(_firstDogId: string): InlineKeyboard {
  return new InlineKeyboard()
    .text(`${unicodeIcons.cancel} Отмена сравнения`, 'compare_cancel')
    .row()
    .text(`${unicodeIcons.back} Назад`, 'main_menu');
}
