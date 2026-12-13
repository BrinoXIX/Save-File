export function validateGame(game){
 if(!game||typeof game!=='object'||Array.isArray(game))throw Error('Invalid game record.');
 if(typeof game.title!=='string'||!game.title.trim()||game.title.length>200)throw Error('Game title must contain 1–200 characters.');
 if(!['playing','completed','hold','backlog','wishlist'].includes(game.status))throw Error('Choose a valid status.');
 if(game.rating!==null&&(typeof game.rating!=='number'||!Number.isFinite(game.rating)||game.rating<0||game.rating>10))throw Error('Rating must be between 0 and 10.');
 for(const field of ['poster','developer','release','genre','synopsis'])if(typeof game[field]!=='string'||game[field].length>10000)throw Error(`Invalid ${field}.`);
 if(game.poster&&!/^https?:\/\//i.test(game.poster))throw Error('Poster links must start with http:// or https://.');
 if(game.release&&!/^\d{4}-\d{2}-\d{2}$/.test(game.release))throw Error('Release date must be YYYY-MM-DD.');
 if(game.rawgId!==undefined&&(!Number.isSafeInteger(game.rawgId)||game.rawgId<=0))throw Error('Invalid RAWG game ID.');
 if(game.review!==undefined&&(typeof game.review!=='string'||game.review.length>10000))throw Error('Review must be text with at most 10,000 characters.');
 for(const [key,limit] of [['platform',500],['shelf',50],['notes',5000]])if(game[key]!==undefined&&(typeof game[key]!=='string'||game[key].length>limit))throw Error('Invalid '+key);
 return game;
}
