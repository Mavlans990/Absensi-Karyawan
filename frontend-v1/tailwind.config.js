/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './user/**/*.ejs',
    './admin/**/*.ejs',
    './public/js/**/*.js'
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'ui-sans-serif', 'system-ui', '-apple-system', 'sans-serif']
      },
      colors: {
        retro: {
          cream: '#FFF4E0',
          creamSoft: '#FFF8EC',
          yellow: '#FFC567',
          pink: '#FB7DA8',
          coral: '#FD5A46',
          purple: '#552CB7',
          green: '#00995E',
          blue: '#058CD7',
          ink: '#111111'
        }
      },
      boxShadow: {
        neo: '4px 4px 0px #111111',
        'neo-sm': '2px 2px 0px #111111',
        'neo-lg': '6px 6px 0px #111111',
        'neo-purple': '6px 6px 0px #552CB7',
        'neo-purple-sm': '4px 4px 0px #552CB7',
        'neo-green': '3px 3px 0px #00995E'
      }
    }
  },
  plugins: []
};
