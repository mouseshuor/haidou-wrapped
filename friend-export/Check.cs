using System;
using System.Linq;
using System.Collections.Generic;
using Obj=System.Collections.Generic.Dictionary<string,object>;
class FriendChecks {
 static void Check(bool v){if(!v)throw new Exception("Unexpected response");}
 static Obj Person(string id, string privacy) {
  return new Obj{{"puuid",id},{"gameName","Example"+id},{"tagLine","777"},{"privacy",privacy},{"summonerId",int.Parse(id)}};
 }
 public static void Main(){
  var owner=Person("1","PUBLIC");
  var all=new Obj{{"friends",new Obj[]{owner,Person("2","PRIVATE"),Person("3","PUBLIC"),Person("3","PUBLIC"),Person("4","UNKNOWN")}}};
  var friends=ReportReader.Friends(owner,all);
  Check(friends.Count==3 && friends[0].name=="Example2#777");
  Func<string,Obj> get=path=>{
    if(path.EndsWith("/2"))return Person("2","PRIVATE");
    if(path.EndsWith("/3"))return Person("3","PUBLIC");
    if(path.EndsWith("/4"))return Person("4","UNKNOWN");
    throw new Exception("Unexpected request");
  };
  foreach(var f in friends)ReportReader.Resolve(f,get,owner);
  Check(friends[0].verified==null && friends[0].status=="private");
  Check(friends[1].verified!=null && friends[1].status=="public");
  Check(friends[2].verified==null && friends[2].status=="unverified");
  var xs=Enumerable.Range(1,10).Select(i=>{var p=Person(i.ToString(),"PUBLIC");p["teamId"]=i<=5?100:200;return p;}).ToArray();
  var row=new Obj{{"gameCreation",1790000000000L},{"gameDuration",790},{"queueId",2400},{"participants",xs}};
  var page=new Obj{{"games",new[]{new Obj{{"json",row}},new Obj{{"json",row}}}}};
  ReportReader.JoinGames(page,owner,friends,new HashSet<long>());
  Check(friends.All(f=>f.together.Count==1));
  var slim=ReportReader.Slim(new Obj{{"h",123},{"mates",new[]{"some"}},{"board",new long[5]},{"puuid","id"},{"t",1234},{"w",true}});
  Check(slim.Count==3 && !friends[0].Summary().ContainsKey("puuid"));
  Console.WriteLine("PASS: roster, duplicate members, same-side records, public/private/unknown and export field allow-list");
 }
}
