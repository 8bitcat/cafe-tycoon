# «Spela ihop»: vänkoden (ett slumpat id som servern tilldelar, ingen e-post, inget konto, inget fritt namn) deklareras
# i App Privacy som USER_ID med syftet APP_FUNCTIONALITY, inte kopplat till användaren och inte för spårning.
# Kopia av stats-server/tools/privacy-statistik.rb med andra NYA/SYFTE. Rör inget annat som redan är deklarerat.
#   ruby tools/privacy-vanner.rb <bundle-id> [visa|lagg-till]
require 'spaceship'

BUNDLE = ARGV[0] or abort('ange bundle-id')
KOMMANDO = ARGV[1] || 'visa'
NYA = %w[USER_ID].freeze
SYFTE = 'APP_FUNCTIONALITY'
SPARA = 'DATA_USED_TO_TRACK_YOU'

IDFIL = File.join(Dir.home, '.secrets', 'apple-id.txt')
abort('SESSION_UTGANGEN – ingen inloggning än: kör mobilfabriken/app/tools/apple-inloggning.ps1') unless File.exist?(IDFIL)
USER = File.read(IDFIL).strip
ENV['FASTLANE_PASSWORD'] = 'anvands-inte-sessionen-kontrolleras-forst'
PIXELCITY_BUNDLE = 'io.eightbitcat.pixelcity'

def session_ok?
  c = Spaceship::TunesClient.new
  c.user = USER
  c.send(:load_session_from_file) && (c.send(:fetch_olympus_session) rescue false) ? true : false
rescue StandardError
  false
end

def logga_in
  abort('SESSION_UTGANGEN – kör mobilfabriken/app/tools/apple-inloggning.ps1 -Tyst, sedan igen') unless session_ok?
  Spaceship::Tunes.login(USER, ENV['FASTLANE_PASSWORD'])
  Spaceship::Tunes.client.teams.each do |t|
    id = t['providerId'] || t.dig('contentProvider', 'contentProviderId')
    Spaceship::Tunes.client.team_id = id
    Spaceship::ConnectAPI.login(USER, ENV['FASTLANE_PASSWORD'], use_portal: false, use_tunes: true, tunes_team_id: id, skip_select_team: true)
    return id if Spaceship::ConnectAPI::App.find(PIXELCITY_BUNDLE)
  end
  abort('hittar inget team med Pixelcity')
end

def rader(app)
  Spaceship::ConnectAPI::AppDataUsage.all(app_id: app.id, includes: 'category,grouping,purpose,dataProtection', limit: 500)
end

def visa(app)
  r = rader(app)
  puts "#{BUNDLE} – App Privacy (#{r.size} rader):"
  r.map { |u| [u.category&.id || '(ingen kategori)', u.purpose&.id, u.data_protection&.id].compact.join(' · ') }.sort.each { |x| puts "  #{x}" }
  puts "publicerad: #{Spaceship::ConnectAPI::AppDataUsagesPublishState.get(app_id: app.id).published ? 'ja' : 'nej'}"
end

logga_in
app = Spaceship::ConnectAPI::App.find(BUNDLE) or abort("ingen app #{BUNDLE}")
case KOMMANDO
when 'visa'
  visa(app)
when 'lagg-till'
  befintliga = rader(app)
  befintliga.select { |u| u.data_protection&.id == 'DATA_NOT_COLLECTED' }.each(&:delete!)
  NYA.each do |kat|
    egna = befintliga.select { |u| u.category&.id == kat && u.purpose && u.data_protection && u.data_protection.id != SPARA }
    skydd = egna.map { |u| u.data_protection.id }.uniq
    skydd = ['DATA_NOT_LINKED_TO_YOU'] if skydd.empty?
    skydd.each do |s|
      next if egna.any? { |u| u.purpose.id == SYFTE && u.data_protection.id == s }
      Spaceship::ConnectAPI::AppDataUsage.create(app_id: app.id, app_data_usage_category_id: kat,
                                                 app_data_usage_protection_id: s, app_data_usage_purpose_id: SYFTE)
      puts "  + #{kat} · #{SYFTE} · #{s}"
    end
  end
  state = Spaceship::ConnectAPI::AppDataUsagesPublishState.get(app_id: app.id)
  state.publish! unless state.published
  visa(app)
else
  abort("okänt kommando #{KOMMANDO}")
end
